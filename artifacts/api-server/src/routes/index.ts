import { Router, type IRouter } from "express";
import healthRouter from "./health";
import conjointRouter from "./conjoint";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/conjoint", conjointRouter);

export default router;
