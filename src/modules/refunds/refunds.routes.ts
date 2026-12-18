import { Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeRoles } from "../../middlewares/role.middleware";
import { processRefundController, requestRefundController } from "./refunds.controller";
const router = Router();
router.post("/", authMiddleware, authorizeRoles("ADMIN"), requestRefundController);
router.patch("/:id/process", authMiddleware, authorizeRoles("ADMIN"), processRefundController);
export default router;
