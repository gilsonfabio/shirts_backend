import { Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeRoles } from "../../middlewares/role.middleware";
import { approvePaymentController, createPaymentAttemptController } from "./payments.controller";
const router = Router();
router.use(authMiddleware);
router.post("/orders/:pedidoId/attempts", createPaymentAttemptController);
router.post("/admin/:pagamentoId/approve", authorizeRoles("ADMIN"), approvePaymentController);
export default router;
