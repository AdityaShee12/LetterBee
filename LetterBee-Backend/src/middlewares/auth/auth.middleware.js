import { ApiError } from "../../utils/response/ApiError.js";
import { asyncHandler } from "../../utils/handlers/asyncHandler.js";
import jwt from "jsonwebtoken";
import { User } from "../../models/user/user.model.js";

export const verifyJWT = asyncHandler(async (req, res, next) => {

    const token =
        req.cookies?.accessToken ||
        req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
        throw new ApiError(401, "System didn't find any token");
    }

    let decodedToken;

    try {
        decodedToken = jwt.verify(
            token,
            process.env.ACCESS_TOKEN_SECRET
        ); console.log("Token", decodedToken);

    } catch (error) {
        throw new ApiError(401, "Invalid or expired access token");
    }

    const user = await User.findById(decodedToken?._id)
        .select("-password -refreshToken");

    if (!user) {
        throw new ApiError(401, "User not found");
    }
    if (user.activeSessionId !== decodedToken.activeSessionId) {

        return res.status(401).json({
            message: "Your account is logged in on another device",
            code: "SESSION_REPLACED"
        });
    }
    console.log("munna", user);

    req.user = user;

    next();
});