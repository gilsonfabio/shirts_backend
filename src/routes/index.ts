
import { Router } from "express";

import db from "../config/database";

import authRoutes from "../modules/auth/auth.routes";
import profileRoutes from "../modules/profile/profile.routes";
import addressesRoutes from "../modules/addresses/addresses.routes";
import productsRoutes from "../modules/products/products.routes";

import { authMiddleware } from "../middlewares/auth.middleware";
import { authorizeRoles } from "../middlewares/role.middleware";
import productVariationsRoutes from "../modules/product-variations/product-variations.routes";
import productImagesRoutes from "../modules/product-images/product-images.routes";
import categoriesRoutes from "../modules/categories/categories.routes";
import productCategoriesRoutes from "../modules/product-categories/product-categories.routes";
import collectionsRoutes from "../modules/collections/collections.routes";
import cartRoutes from "../modules/cart/cart.routes";
import ordersRoutes from "../modules/orders/orders.routes";
import ordersAdminRoutes from "../modules/orders/orders.admin.routes";
import paymentsRoutes from "../modules/payments/payments.routes";
import refundsRoutes from "../modules/refunds/refunds.routes";
import shippingRoutes from "../modules/shipping/shipping.routes";
import shippingOptionsRoutes from "../modules/shipping/shipping-options.routes";
import orderHistoryRoutes from "../modules/order-history/order-history.routes";
import orderSettingsRoutes from "../modules/order-settings/order-settings.routes";
import processingQueueRoutes from "../modules/processing-queue/processing-queue.routes";

const router = Router();

// Health check
router.get("/health", async (_req, res, next) => {
  try {
    await db.raw("SELECT 1");

    res.status(200).json({
      status: true,
      message: "API Shirts funcionando.",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

// Módulos
router.use("/auth", authRoutes);
router.use("/profile", profileRoutes);
router.use("/addresses", addressesRoutes);
router.use("/products", productsRoutes);
router.use("/product-variations", productVariationsRoutes);
router.use("/product-images", productImagesRoutes);
router.use("/categories", categoriesRoutes);
router.use("/product-categories", productCategoriesRoutes);
router.use("/collections", collectionsRoutes);
router.use("/cart", cartRoutes);
router.use("/orders", ordersRoutes);
router.use("/admin/orders", ordersAdminRoutes);
router.use("/payments", paymentsRoutes);
router.use("/refunds", refundsRoutes);
router.use("/admin/order-deliveries", shippingRoutes);
router.use("/shipping-options", shippingOptionsRoutes);
router.use("/order-history", orderHistoryRoutes);
router.use("/admin/order-settings", orderSettingsRoutes);
router.use("/admin/processing-queue", processingQueueRoutes);

// Usuário autenticado
router.get("/auth/me", authMiddleware, (req, res) => {
  res.json({
    success: true,
    data: {
      usuario: req.usuario,
    },
  });
});

// Acesso administrativo
router.get(
  "/admin",
  authMiddleware,
  authorizeRoles("ADMIN"),
  (req, res) => {
    res.json({
      success: true,
      message: "Acesso administrativo autorizado.",
      usuario: req.usuario,
    });
  },
);

export default router;
