import { Router, type IRouter } from "express";
import healthRouter from "./health";
import conjointRouter from "./conjoint";
import surveysRouter from "./surveys";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/conjoint", conjointRouter);
router.use("/surveys", surveysRouter);

export default router;
