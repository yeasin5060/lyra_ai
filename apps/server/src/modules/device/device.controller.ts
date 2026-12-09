import type { Request, Response } from "express";
import { deviceService } from "./device.service.js";
import { clampText, sanitizePhoneNumber } from "../../security/security-guard.service.js";

export class DeviceController {
  public async getStatus(_req: Request, res: Response): Promise<void> {
    const devices = await deviceService.getConnectedDevices();
    const activeCall = deviceService.getActiveCall();
    res.json({
      success: true,
      data: {
        devices,
        activeCall,
        primaryDevice: devices[0] || null
      }
    });
  }

  public async connectWireless(req: Request, res: Response): Promise<void> {
    const { ip, port } = req.body as { ip?: string; port?: number };
    if (!ip) {
      res.status(400).json({ success: false, message: "IP address is required" });
      return;
    }
    const result = await deviceService.connectWirelessDevice(ip, port || 5555);
    res.json(result);
  }

  public async syncContacts(_req: Request, res: Response): Promise<void> {
    const result = await deviceService.syncContactsFromAdb();
    res.json(result);
  }

  public async syncNotifications(_req: Request, res: Response): Promise<void> {
    const result = await deviceService.syncNotificationsFromAdb();
    res.json(result);
  }

  public async getContacts(_req: Request, res: Response): Promise<void> {
    const contacts = await deviceService.getContactsAsync();
    res.json({ success: true, data: contacts });
  }

  public async addContact(req: Request, res: Response): Promise<void> {
    const { name, nameBangla, phone, relationship, color } = req.body;
    if (!name || typeof name !== "string" || !phone || typeof phone !== "string") {
      res.status(400).json({ success: false, message: "Name and phone number are required" });
      return;
    }
    const safePhone = sanitizePhoneNumber(phone);
    if (!safePhone) {
      res.status(400).json({ success: false, message: "Invalid phone number format" });
      return;
    }
    const contact = await deviceService.addContact({
      name: clampText(name, 80),
      nameBangla: typeof nameBangla === "string" ? clampText(nameBangla, 80) : clampText(name, 80),
      phone: safePhone,
      relationship: typeof relationship === "string" ? clampText(relationship, 60) : undefined,
      color: typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#10B981"
    });
    res.json({ success: true, data: contact });
  }

  public async initiateCall(req: Request, res: Response): Promise<void> {
    const { target } = req.body as { target?: string };
    if (!target) {
      res.status(400).json({ success: false, message: "Target contact name or phone number is required" });
      return;
    }
    try {
      const session = await deviceService.initiateCall(target);
      res.json({ success: true, data: session });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        message: error?.message || "Contact or phone number not found"
      });
    }
  }

  public async endCall(_req: Request, res: Response): Promise<void> {
    const result = await deviceService.endCall();
    res.json(result);
  }
}

export const deviceController = new DeviceController();
