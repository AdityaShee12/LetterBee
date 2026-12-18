import { Router } from "express";
import { createGroup, fetchGroups, groupMessage, updateGroupMembers, updateGroupDetails, exitGroup, updateGroupPhoto } from "../controllers/group/group.controller.js";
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
router.route("/updateGroupPhoto").post(
    upload.fields([
        {
            name: "groupPhoto",
            maxCount: 1,
        },
    ]),
    verifyJWT,
    updateGroupPhoto,
);
router.route("/exitGroup").post(
    verifyJWT,
    exitGroup,
);

export default router;
