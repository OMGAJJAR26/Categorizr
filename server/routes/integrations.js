import express from "express";
import {
  quickbooksConnect,
  quickbooksCallback,
  quickbooksStatus,
  quickbooksDisconnect,
  quickbooksUploadReceipt,
  quickbooksGetExpense,
  quickbooksDeleteExpense,
  xeroConnect,
  xeroCallback,
  xeroUploadReceipt,
  xeroStatus,
  freshbooksClassicConnect,
  freshbooksClassicStatus,
  freshbooksClassicUploadReceipt,
  freshbooksClassicCallback,
  sageIntacctConnect,
  sageIntacctStatus,
  sageIntacctUpload,
  sageBusinessCloudUpload,
} from "../controllers/integrationsController.js";
import {
  requireUser,
  gmailConnectUrl,
  gmailCallback,
  gmailStatus,
  gmailDisconnect,
  gmailScan,
  gmailConfirm,
  gmailRelease,
  gmailImportedReceipts,
} from "../controllers/gmailController.js";

const router = express.Router();

// QuickBooks
router.get("/quickbooks/connect", quickbooksConnect);
router.get("/quickbooks/callback", quickbooksCallback);
router.get("/quickbooks/status", quickbooksStatus);
router.delete("/quickbooks/disconnect", quickbooksDisconnect);
router.post("/quickbooks/disconnect", quickbooksDisconnect);
router.post("/quickbooks/receipts", quickbooksUploadReceipt);
router.get("/quickbooks/expense", quickbooksGetExpense);
router.post("/quickbooks/expense/delete", quickbooksDeleteExpense);

// Gmail (read-only) eReceipt import. Every call but the Google callback is for a signed-in user.
router.post("/gmail/connect-url", requireUser, gmailConnectUrl);
router.get("/gmail/callback", gmailCallback);
router.get("/gmail/status", requireUser, gmailStatus);
router.delete("/gmail/disconnect", requireUser, gmailDisconnect);
router.post("/gmail/scan", requireUser, gmailScan);
router.post("/gmail/confirm", requireUser, gmailConfirm);
router.post("/gmail/release", requireUser, gmailRelease);
router.get("/gmail/imported-receipts", requireUser, gmailImportedReceipts);

// Xero
router.get("/xero/connect", xeroConnect);
router.get("/xero/callback", xeroCallback);
router.post("/xero/receipts", xeroUploadReceipt);
router.get("/xero/status", xeroStatus);

// FreshBooks Classic
router.get("/freshbooks-classic/connect", freshbooksClassicConnect);
router.get("/freshbooks-classic/status", freshbooksClassicStatus);
router.get("/freshbooks-classic/callback", freshbooksClassicCallback);
router.post("/freshbooks-classic/receipts", freshbooksClassicUploadReceipt);

// Sage Intacct (XML API)
router.get("/sage-intacct/connect", sageIntacctConnect);
router.get("/sage-intacct/status", sageIntacctStatus);
router.post("/sage-intacct/receipts", sageIntacctUpload);

// Sage Business Cloud
router.post("/sage-bc/receipts", sageBusinessCloudUpload);

export default router;
