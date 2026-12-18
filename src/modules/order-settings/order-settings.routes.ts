import { Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeRoles } from "../../middlewares/role.middleware";
import { listOrderSettingsController, upsertOrderSettingController } from "./order-settings.controller";
const router = Router();
router.use(authMiddleware, authorizeRoles("ADMIN"));
router.get("/", listOrderSettingsController);
router.put("/:chave", upsertOrderSettingController);
export default router;
