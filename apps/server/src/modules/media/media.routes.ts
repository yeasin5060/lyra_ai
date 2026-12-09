import { Router, type Router as ExpressRouter } from "express";
import { mediaController } from "./media.controller.js";

const router: ExpressRouter = Router();

router.get("/messages", (req, res) => {
  void mediaController.getMessages(req, res);
});
router.post("/messages", (req, res) => {
  void mediaController.ingestMessage(req, res);
});
router.post("/sync-device", (req, res) => {
  void mediaController.syncDeviceMessages(req, res);
});
router.get("/webhook", (req, res) => {
  mediaController.verifyWebhook(req, res);
});
router.post("/webhook", (req, res) => {
  void mediaController.receiveWebhook(req, res);
});
router.get("/events", (req, res) => mediaController.getEvents(req, res));
router.get("/stats", (req, res) => {
  void mediaController.getStats(req, res);
});
router.get("/:id", (req, res) => mediaController.getPlatform(req, res));
router.get("/", (req, res) => {
  void mediaController.getAllPlatforms(req, res);
});

export default router;
