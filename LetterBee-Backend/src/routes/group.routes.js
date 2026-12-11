import { Router } from "express";
import { createGroup, fetchGroups, groupMessage, updateGroupMembers,updateGroupDetails } from "../controllers/group/group.controller.js";
import { upload } from "../middlewares/upload/multer.middleware.js"
import { verifyJWT } from "../middlewares/auth/auth.middleware.js"

const router = Router();

router.route("/createGroup").post(
    upload.fields([
        {
            name: "groupAvatar",
            maxCount: 1,
        },
    ]),
    verifyJWT,
    createGroup,
);
router.route("/fetchGroups").get(
    verifyJWT,
    fetchGroups,
);
router.route("/groupMessage").get(
    verifyJWT,
    groupMessage
);
router.route("/updateGroupMembers").post(
    verifyJWT,
    updateGroupMembers,
);
router.route("/updateGroupDetails").post(
    verifyJWT,
    updateGroupDetails,
);

export default router;
