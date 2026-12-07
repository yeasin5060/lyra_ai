import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {
  getSanitizedProcessEnv,
  validateMathExpression,
  validateSandboxCode
} from "../../security/security-guard.service.js";

const MAX_OUTPUT_BYTES = 32 * 1024;

export interface CodeExecutionResult {
  success: boolean;
  language: "python" | "javascript" | "bash";
  stdout: string;
  stderr: string;
  executionTimeMs: number;
  exitCode: number | null;
}

export class CodeRunnerService {
  /**
   * Executes Python code securely inside sandbox guards with timeout and returns real stdout/stderr.
   */
  public async executePython(code: string, timeoutMs = 8000): Promise<CodeExecutionResult> {
    const startTime = Date.now();
    const check = validateSandboxCode(code, "python");
    if (!check.safe) {
      return {
        success: false,
        language: "python",
        stdout: "",
        stderr: check.reason || "Blocked by security policy.",
        executionTimeMs: 0,
        exitCode: -1
      };
    }

    const tempDir = os.tmpdir();
    const tempFile = path.join(tempDir, `lyra_script_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.py`);

    try {
      await fs.writeFile(tempFile, code, "utf-8");

      return await new Promise<CodeExecutionResult>((resolve) => {
        let stdout = "";
        let stderr = "";

        const child = spawn("python", [tempFile], {
          timeout: Math.min(timeoutMs, 10000),
          env: getSanitizedProcessEnv()
        });

        child.stdout.on("data", (data) => {
          if (stdout.length < MAX_OUTPUT_BYTES) {
            stdout += data.toString("utf-8").slice(0, MAX_OUTPUT_BYTES - stdout.length);
          }
        });

        child.stderr.on("data", (data) => {
          if (stderr.length < MAX_OUTPUT_BYTES) {
            stderr += data.toString("utf-8").slice(0, MAX_OUTPUT_BYTES - stderr.length);
          }
        });

        child.on("error", (err) => {
          resolve({
            success: false,
            language: "python",
            stdout: stdout.trim(),
            stderr: `Execution error: ${err.message}`,
            executionTimeMs: Date.now() - startTime,
            exitCode: -1
          });
        });

        child.on("close", (codeVal) => {
          resolve({
            success: codeVal === 0,
            language: "python",
            stdout: stdout.trim(),
            stderr: stderr.trim(),
            executionTimeMs: Date.now() - startTime,
            exitCode: codeVal
          });
        });
      });
    } catch (err: any) {
      return {
        success: false,
        language: "python",
        stdout: "",
        stderr: err?.message || "File I/O or execution failure",
        executionTimeMs: Date.now() - startTime,
        exitCode: -1
      };
    } finally {
      try {
        await fs.unlink(tempFile);
      } catch {}
    }
  }

  /**
   * Executes JavaScript code snippet securely via Node.js with secret stripping & sandbox check.
   */
  public async executeJavaScript(code: string, timeoutMs = 8000): Promise<CodeExecutionResult> {
    const startTime = Date.now();
    const check = validateSandboxCode(code, "javascript");
    if (!check.safe) {
      return {
        success: false,
        language: "javascript",
        stdout: "",
        stderr: check.reason || "Blocked by security policy.",
        executionTimeMs: 0,
        exitCode: -1
      };
    }

    return await new Promise<CodeExecutionResult>((resolve) => {
      let stdout = "";
      let stderr = "";

      const child = spawn("node", ["-e", code], {
        timeout: Math.min(timeoutMs, 10000),
        env: getSanitizedProcessEnv()
      });

      child.stdout.on("data", (data) => {
        if (stdout.length < MAX_OUTPUT_BYTES) {
          stdout += data.toString("utf-8").slice(0, MAX_OUTPUT_BYTES - stdout.length);
        }
      });

      child.stderr.on("data", (data) => {
        if (stderr.length < MAX_OUTPUT_BYTES) {
          stderr += data.toString("utf-8").slice(0, MAX_OUTPUT_BYTES - stderr.length);
        }
      });

      child.on("error", (err) => {
        resolve({
          success: false,
          language: "javascript",
          stdout: stdout.trim(),
          stderr: `Execution error: ${err.message}`,
          executionTimeMs: Date.now() - startTime,
          exitCode: -1
        });
      });

      child.on("close", (codeVal) => {
        resolve({
          success: codeVal === 0,
          language: "javascript",
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          executionTimeMs: Date.now() - startTime,
          exitCode: codeVal
        });
      });
    });
  }

  /**
   * Safe evaluation of mathematical expressions after strict token validation.
   */
  public async evalPythonMath(expression: string): Promise<string> {
    const check = validateMathExpression(expression);
    if (!check.valid) {
      return check.reason || "Invalid math expression.";
    }
    const pythonExpr = check.sanitized.replace(/\^/g, "**");
    const script = `import math\ntry:\n    res = ${pythonExpr}\n    print(res)\nexcept Exception as e:\n    print(f"Error: {e}")`;
    const result = await this.executePython(script, 4000);
    return result.stdout || result.stderr || "No output";
  }

  /**
   * Server hardware and operating system metrics.
   */
  public getSystemMetrics() {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const cpus = os.cpus();

    return {
      platform: os.platform(),
      osType: os.type(),
      arch: os.arch(),
      hostname: os.hostname(),
      cpuCount: cpus.length,
      cpuModel: cpus[0]?.model || "Generic CPU",
      ramUsedMb: Math.round(usedMem / (1024 * 1024)),
      ramTotalMb: Math.round(totalMem / (1024 * 1024)),
      ramPercent: Math.round((usedMem / totalMem) * 100),
      uptimeHours: Number((os.uptime() / 3600).toFixed(2))
    };
  }
}

export const codeRunnerService = new CodeRunnerService();
