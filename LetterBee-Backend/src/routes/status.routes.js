import { Router } from "express";
import { statusUpload, statusShow } from "../controllers/user/status.controller.js";
import { upload } from "../middlewares/upload/multer.middleware.js";
import { verifyJWT } from "../middlewares/auth/auth.middleware.js";

const router = Router();

router.route("/uploadStatus").post(
  upload.fields([
    {
      name: "status",
      maxCount: 1,
    },
  ]),
  verifyJWT,
  statusUpload,
);
router.route("/statusShow").post(verifyJWT, statusShow);

export default router;
