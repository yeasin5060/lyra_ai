import { Router, type Router as ExpressRouter } from "express";
import { deviceController } from "./device.controller.js";

const router: ExpressRouter = Router();

router.get("/status", (req, res) => {
  void deviceController.getStatus(req, res);
});
router.post("/connect", (req, res) => {
  void deviceController.connectWireless(req, res);
});
router.get("/contacts", (req, res) => {
  deviceController.getContacts(req, res);
});
router.post("/contacts", (req, res) => {
  deviceController.addContact(req, res);
});
router.post("/call", (req, res) => {
  void deviceController.initiateCall(req, res);
});
router.post("/end-call", (req, res) => {
  void deviceController.endCall(req, res);
});

export default router;
