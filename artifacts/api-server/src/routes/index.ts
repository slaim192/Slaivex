import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import businessRouter from "./business";
import dashboardRouter from "./dashboard";
import salesRouter from "./sales";
import inventoryRouter from "./inventory";
import customersRouter from "./customers";
import suppliersRouter from "./suppliers";
import debtsRouter from "./debts";
import expensesRouter from "./expenses";
import reportsRouter from "./reports";
import goalsRouter from "./goals";
import aiRouter from "./ai";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/business", businessRouter);
router.use("/dashboard", dashboardRouter);
router.use("/sales", salesRouter);
router.use(inventoryRouter); // /products and /categories
router.use("/customers", customersRouter);
router.use("/suppliers", suppliersRouter);
router.use("/debts", debtsRouter);
router.use("/expenses", expensesRouter);
router.use("/reports", reportsRouter);
router.use("/goals", goalsRouter);
router.use("/ai", aiRouter);

export default router;
