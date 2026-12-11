import { useState } from "react";
import { useDispatch } from "react-redux";
import { setGroupMessage } from "../../features/groupMessageSlice";
import { userAPI, groupAPI } from "../../api/api";
import { FaUserPlus } from "react-icons/fa";

const MembersComponent = ({
    groupId,
    members = [],
    createdBy,
    myId
}) => {

    const dispatch = useDispatch();
    const [friends, setFriends] = useState([]);
    const [chooseMember, setChooseMember] = useState(false);
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(false);

    // Convert member object or ID into string ID
    const getMemberId = (member) => {
        if (!member) return "";

        return String(
            typeof member === "string"
                ? member
                : member._id || member.id || ""
        );
    };

    // Fetch users
    const handleAddMembers = async () => {
        try {
            setFetching(true);

            const response = await userAPI.searchGroupUser(myId);

            console.log("GData:", response?.data);

            // Make sure response is an array
            const users = Array.isArray(response?.data)
                ? response.data
                : [];

            setFriends(users);
            setSelectedMembers([]);
            setChooseMember(true);

        } catch (error) {
            console.error(
                "Fetch users error:",
                error.response?.data || error.message
            );
        } finally {
            setFetching(false);
        }
    };

    // Select / Unselect member
    const handleMemberSelect = (userId) => {
        const id = String(userId);

        setSelectedMembers((prev) =>
            prev.includes(id)
                ? prev.filter((item) => item !== id)
                : [...prev, id]
        );
    };

    // Update group members
    const handleUpdateGroup = async () => {
        if (selectedMembers.length === 0 || loading) return;

        try {
            setLoading(true);

            // Existing group member IDs
            const existingMemberIds = members.map(getMemberId);

            // Remove existing members and current user
            const newMembers = selectedMembers.filter(
                (id) =>
                    !existingMemberIds.includes(String(id)) &&
                    String(id) !== String(myId)
            );

            if (newMembers.length === 0) {
                console.log("No new members to add.");
                return;
            }

            // Send members to backend
            const response = await groupAPI.updateGroupMembers({
                groupId,
                members: newMembers
            });

            if (response?.data?.success) {
                console.log(
                    "Members added successfully:",
                    response.data
                );

                dispatch(setGroupMessage(response?.group));
                setSelectedMembers([]);
                setChooseMember(false);

                // Optional: refresh group data here
            } else {
                console.error(
                    "Failed to update group:",
                    response?.data
                );
            }

        } catch (error) {
            console.error(
                "Update group error:",
                error.response?.data || error.message
            );
        } finally {
            setLoading(false);
        }
    };

    // Filter users who are not already group members
    const availableFriends = friends.filter((friend) => {
        const friendId = getMemberId(friend);

        if (!friendId) return false;

        const alreadyMember = members.some(
            (member) => getMemberId(member) === friendId
        );

        const isCurrentUser = friendId === String(myId);

        return !alreadyMember && !isCurrentUser;
    });

    return (
        <div className="p-4">
            {/* Header: count + Add Members button */}
            <div className="mb-3 flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">
                    {members.length} {members.length === 1 ? "Member" : "Members"}
                </p>

                <button
                    type="button"
                    onClick={handleAddMembers}
                    disabled={fetching || chooseMember}
                    title="Add Members"
                    className="flex items-center gap-1.5 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] px-3 py-1.5 text-xs font-medium text-[#3D4DB7] transition-colors hover:border-[#3D4DB7] hover:bg-[#3D4DB7] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <FaUserPlus size={13} />
                    Add
                </button>
            </div>

            {/* Existing Members */}
            <div className="space-y-2">
                {members.map((member) => {
                    const id = getMemberId(member);

                    const name =
                        typeof member === "string"
                            ? `User ${id.slice(-4)}`
                            : member?.fullName || member?.name || `User ${id.slice(-4)}`;

                    const avatar = typeof member === "string" ? null : member?.avatar;
                    const isAdmin = id === getMemberId(createdBy);
                    const isMe = id === String(myId);

                    return (
                        <div
                            key={id}
                            className="flex items-center gap-3 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] px-3 py-2"
                        >
                            {avatar ? (
                                <img src={avatar} alt={name} className="h-9 w-9 shrink-0 rounded-full object-cover" />
                            ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3D4DB7] text-sm font-semibold text-white">
                                    {name[0]?.toUpperCase()}
                                </div>
                            )}

                            <span className="min-w-0 flex-1 truncate text-sm text-[#1a1a2e]">
                                {name}
                                {isMe && <span className="ml-1 text-[#9090a8]">(You)</span>}
                            </span>

                            {isAdmin && (
                                <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
                                    Admin
                                </span>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Select New Members */}
            {chooseMember && (
                <div className="mt-4 rounded-2xl border border-[#d6d8ef] bg-white p-3">
                    <div className="mb-2 flex items-center justify-between">
                        <p className="text-sm font-semibold text-[#1a1a2e]">Add members</p>
                        {selectedMembers.length > 0 && (
                            <span className="rounded-full bg-[#eef0fb] px-2 py-0.5 text-[10px] font-medium text-[#3D4DB7]">
                                {selectedMembers.length} selected
                            </span>
                        )}
                    </div>

                    {fetching ? (
                        <p className="py-4 text-center text-sm text-[#9090a8]">Loading users...</p>
                    ) : availableFriends.length === 0 ? (
                        <p className="py-4 text-center text-sm text-[#9090a8]">
                            No new users available to add.
                        </p>
                    ) : (
                        <ul className="custom-scrollbar flex max-h-52 flex-col gap-1 overflow-y-auto">
                            {availableFriends.map((friend) => {
                                const friendId = getMemberId(friend);
                                const isSelected = selectedMembers.includes(friendId);

                                return (
                                    <li
                                        key={friendId}
                                        onClick={() => handleMemberSelect(friendId)}
                                        className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors ${isSelected
                                            ? "border-[#3D4DB7]/40 bg-[#eef0fb]"
                                            : "border-transparent hover:bg-[#f4f6fb]"
                                            }`}
                                    >
                                        {friend.avatar ? (
                                            <img
                                                src={friend.avatar}
                                                alt={friend.fullName || "User"}
                                                className="h-10 w-10 shrink-0 rounded-full object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3D4DB7] font-semibold text-white">
                                                {friend.fullName?.[0]?.toUpperCase() || "U"}
                                            </div>
                                        )}

                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-[#1a1a2e]">
                                                {friend.fullName || "Unknown User"}
                                            </p>
                                            <p className="truncate text-xs text-[#9090a8]">
                                                @{friend.userName || "unknown"}
                                            </p>
                                        </div>

                                        <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={() => handleMemberSelect(friendId)}
                                            onClick={(e) => e.stopPropagation()}
                                            className="h-4 w-4 accent-[#3D4DB7]"
                                        />
                                    </li>
                                );
                            })}
                        </ul>
                    )}

                    {/* Buttons */}
                    <div className="mt-3 flex gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                setChooseMember(false);
                                setSelectedMembers([]);
                            }}
                            className="flex-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2 text-sm text-[#9090a8] transition-colors hover:border-red-400/60 hover:text-red-400"
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            disabled={selectedMembers.length === 0 || loading}
                            onClick={handleUpdateGroup}
                            className="flex-1 rounded-xl bg-[#3D4DB7] py-2 text-sm font-semibold text-white shadow-lg shadow-[#3D4DB7]/30 transition-all hover:bg-[#3041a3] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {loading
                                ? "Updating..."
                                : selectedMembers.length > 0
                                    ? `Add ${selectedMembers.length}`
                                    : "Add"}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MembersComponent;