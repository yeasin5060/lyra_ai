import { Router, type Router as ExpressRouter } from "express";
import { integrationsController } from "./integrations.controller.js";

const router: ExpressRouter = Router();

router.get("/profile", (req, res) => {
  void integrationsController.getProfile(req, res);
});

router.get("/accounts", (req, res) => {
  void integrationsController.getAccounts(req, res);
});

router.post("/accounts/:id", (req, res) => {
  void integrationsController.updateAccount(req, res);
});

export default router;
