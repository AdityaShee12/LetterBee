import { asyncHandler } from "../../utils/handlers/asyncHandler.js";
import { Group } from "../../models/group/group.model.js";
import { GroupMessage } from "../../models/chat/groupMessage.model.js";
import { uploadOnCloudinary } from "../../utils/storage/cloudinary.js"
import mongoose from "mongoose";
import { ApiError } from "../../utils/response/ApiError.js";
import { ApiResponse } from "../../utils/response/ApiResponse.js";

const createGroup = asyncHandler(async (req, res) => {

  const { userId, name, bio, subject, members } = req.body;
  console.log("LOG", userId, name, bio, subject, members);

  const avatarLocalPath = req.files?.groupAvatar[0]?.path;

  const avatar = await uploadOnCloudinary(avatarLocalPath);
  console.log("Ava", avatar);

  const group = await Group.create({
    name,
    avatar: avatar.url,
    members,
    bio,
    subject,
    createdBy: userId,
  })

  res.status(201).json(group);
});

const fetchGroups = asyncHandler(async (req, res) => {
  try {
    const { userId } = req.query;

    const groups = await Group.find({
      $or: [
        { members: userId },
        { leavingMembers: userId }
      ],
    }).sort({ createdAt: -1 });
    console.log("groups", groups);

    res.json(groups);
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});

const groupMessage = asyncHandler(async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ error: "User ID is required" });
    }

    const chatRooms = await GroupMessage.find({
      "groupMembers.id": new mongoose.Types.ObjectId(userId),
    }).sort({ updatedAt: -1 });

    console.log("CR", chatRooms);

    const userData = chatRooms.map((chat) => {
      const lastMessage =
        chat.messages && chat.messages.length > 0
          ? chat.messages[chat.messages.length - 1]
          : null;
      console.log(lastMessage);
      return {
        groupId: chat._id,
        groupName: chat.groupName,
        groupAvatar: chat.groupAvatar,
        groupAbout: chat.groupAbout,
        groupMembers: chat.groupMembers,
        lastMessage: lastMessage
          ? {
            text: lastMessage.text || null,
            file: lastMessage.file || null,
            sender: lastMessage.sender
              ? {
                name: lastMessage.sender.name,
              }
              : null,
          }
          : null,
      };
    });

    res.json(userData);
  } catch (error) {
    console.error("GroupMessage Error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

const searchGroup = asyncHandler(async (req, res) => {

  try {
    const { query, userId } = req.query;

    if (!query) return res.json([]);

    const groups = await Group.find(
      { name: { $regex: query, $options: "i" } },
      { _id: { $ne: userId } },
    );

    let groupData = [];



    res.json(userData);
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});

const updateGroupMembers = asyncHandler(async (req, res) => {

  const { groupId, members } = req.body;
  console.log("LOG", groupId, members);

  const group = await Group.findByIdAndUpdate(
    groupId,
    {
      $addToSet: {
        members: { $each: members }
      }
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (!group) {
    return res.status(404).json({
      success: false,
      message: "Group not found"
    });
  }

  res.status(200).json({
    success: true,
    message: "Members added successfully",
    group
  });
});

const updateGroupDetails = asyncHandler(async (req, res) => {

  const { groupId, editGroup } = req.body;

  console.log("LOG", editGroup);

  const { name, subject, bio } = editGroup;

  const group = await Group.findByIdAndUpdate(
    groupId,
    {
      $set: {
        name,
        subject,
        bio
      }
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (!group) {
    return res.status(404).json({
      success: false,
      message: "Group not found"
    });
  }

  res.status(200).json({
    success: true,
    message: "Group details updated successfully",
    group
  });
});

const updateGroupPhoto = asyncHandler(async (req, res) => {

  const { groupId } = req.body;

  const groupPhoto = req.files?.groupPhoto[0]?.path;

  if (!groupPhoto) {
    throw new ApiError(400, "Group Photo is required. Group couddn't find.");
  }

  const avatar = await uploadOnCloudinary(groupPhoto);

  const updatedGroup = await Group.findByIdAndUpdate(
    groupId,
    {
      avatar: avatar?.url
    },
    { new: true });
  console.log("UGD", updatedGroup);

  return res
    .status(201)
    .json(new ApiResponse(200, updatedGroup, "Group photo updated successfully"));
});

const exitGroup = asyncHandler(async (req, res) => {

  const { groupId, userId } = req.body;

  const group = await Group.findByIdAndUpdate(
    groupId,
    {
      $pull: {
        members: userId
      },
      $addToSet: {
        leavingMembers: userId
      },
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (!group) {
    return res.status(404).json({
      success: false,
      message: "Group not found"
    });
  }

  res.status(200).json({
    success: true,
    message: "User removed from group successfully",
    group
  });
});

export {
  createGroup,
  fetchGroups,
  groupMessage,
  searchGroup,
  updateGroupMembers,
  updateGroupDetails,
  updateGroupPhoto,
  exitGroup
};