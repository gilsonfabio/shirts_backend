import { Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeRoles } from "../../middlewares/role.middleware";
import { processQueueController, requeueFailedJobController } from "./processing-queue.controller";
const router = Router();
router.use(authMiddleware, authorizeRoles("ADMIN"));
router.post("/process", processQueueController);
router.post("/:id/retry", requeueFailedJobController);
export default router;
