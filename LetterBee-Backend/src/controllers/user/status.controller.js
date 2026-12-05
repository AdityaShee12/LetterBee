import { asyncHandler } from "../../utils/handlers/asyncHandler.js";
import { ApiError } from "../../utils/response/ApiError.js";
import { User } from "../../models/user/user.model.js";
import { ApiResponse } from "../../utils/response/ApiResponse.js";
import { uploadOnCloudinary } from "../../utils/storage/cloudinary.js";
import { Status } from "../../models/user/status.model.js";
import { FriendRequest } from "../../models/friendRequest/friendRequest.model.js";

const statusUpload = asyncHandler(async (req, res) => {

  const { userId, userName } = req.body;

  console.log("Username", userName);

  const statusLocalPath = req.files?.status?.[0]?.path;

  const status = await uploadOnCloudinary(statusLocalPath);
  if (!status?.url) {
    throw new ApiError(400, "Failed to upload status file");
  }

  let existingStatus = await Status.findOne({ "uploader.id": userId });

  if (existingStatus) {
    existingStatus.status.push({
      file: status.url,
      timestamp: new Date(),
    });
    await existingStatus.save();
  } else {
    existingStatus = await Status.create({
      uploader: { id: userId, name: userName },
      status: [{ file: status.url, timestamp: new Date() }],
    });
  }

  const userData = existingStatus.status.map((s) => s.file);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        userData,
        existingStatus
          ? "All status files fetched successfully"
          : "Status uploaded successfully",
      ),
    );
});

const statusShow = asyncHandler(async (req, res) => {

  const { userId } = req.body; console.log("UID", userId);

  const user = await User.findById(userId).select("-password -refreshToken");

  if (!user) {
    return res.status(404).json(new ApiResponse(404, null, "User not found"));
  }

  const userStatuses = await Status.find({ "uploader.id": userId }).lean();
  const usersData = userStatuses.flatMap((item) =>
    item.status.map((s) => s.file),
  );

  // Step 1: Find all accepted friend requests of logged-in user
  const acceptedFriends = await FriendRequest.find({
    $or: [
      { "sender.id": user._id },
      { "receiver.id": user._id },
    ],
    status: "accepted",
  }).lean();

  // Step 2: Get other users' IDs
  const friendIds = acceptedFriends.map((request) => {
    return request.sender.id.toString() === user._id.toString()
      ? request.receiver.id
      : request.sender.id;
  });

  // Step 3: Fetch statuses of all accepted friends
  const friendsData = friendIds.length
    ? (
      await Promise.all(
        friendIds.map(async (friendId) => {
          const friendStatuses = await Status.find({
            "uploader.id": friendId.toString(),
          }).lean();

          if (!friendStatuses.length) return null;

          const name = friendStatuses[0].uploader.name;

          const files = friendStatuses.flatMap((item) =>
            item.status.map((s) => s.file)
          );

          return {
            friendName: name,
            statuses: files,
          };
        })
      )
    ).filter(Boolean)
    : []; console.log("FDAta", acceptedFriends, friendIds, friendsData);


  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { usersData, friendsData },
        "User and friends' statuses",
      ),
    );
});

export {
  statusUpload,
  statusShow,
};
