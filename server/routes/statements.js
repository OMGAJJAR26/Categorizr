import express from "express";
import { requireUser } from "../middleware/requireUser.js";
import { create, getOne, listAll, matchedReceipts, patchLines, remove } from "../controllers/statementController.js";

const router = express.Router();
router.use(requireUser);
router.get("/", listAll);
router.post("/", create);
router.get("/matched-receipts", matchedReceipts); // before /:id
router.patch("/lines", patchLines);
router.get("/:id", getOne);
router.delete("/:id", remove);

export default router;
