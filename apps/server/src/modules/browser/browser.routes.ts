import { Router } from "express";
import { browserController } from "./browser.controller.js";

const router: Router = Router();

router.post("/inspect", (req, res) => browserController.inspectPage(req, res));

export default router;