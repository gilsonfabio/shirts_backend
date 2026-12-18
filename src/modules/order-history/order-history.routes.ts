import { Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { listOrderHistoryController } from "./order-history.controller";
const router = Router();
router.use(authMiddleware);
router.get("/:pedidoId", listOrderHistoryController);
export default router;
