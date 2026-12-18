import { Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeRoles } from "../../middlewares/role.middleware";
import { updateOrderDeliveryController } from "./shipping.controller";
const router = Router();
router.use(authMiddleware, authorizeRoles("ADMIN"));
router.patch("/:pedidoId", updateOrderDeliveryController);
export default router;
