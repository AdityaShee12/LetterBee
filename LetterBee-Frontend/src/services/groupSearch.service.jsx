import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { debounce } from "lodash";
import { groupAPI, userAPI } from "../api/api.js";
import { AiOutlineSearch } from "react-icons/ai";
import { setGroupMessage } from "../features/groupMessageSlice.js";
// import CryptoJS from "crypto-js";
// import socket from "../sockets/socket.js";
// // import { groupAPI } from "../api/api";
// import { setSelectUser } from "../features/userSlice";

const GroupSearch = () => {

    const [groupId, setGroupId] = useState("");
    const [userId, setUserId] = useState("");
    const [groupDetails, setGroupDetails] = useState(false);
    const [groupName, setGroupName] = useState("");
    const [name, setFullName] = useState("");
    const [groupBio, setGroupBio] = useState("");
    const [groupSubject, setGroupSubject] = useState("");
    const [groupAvatar, setGroupAvatar] = useState(null);
    const [groupMembers, setGroupMembers] = useState([]);
    const [groupAbout, setGroupAbout] = useState("");
    const [group, setGroup] = useState();
    const [userName, setUserName] = useState("");
    const [email, setEmail] = useState();
    const [avatar, setAvatar] = useState("");
    const [about, setAbout] = useState("");
    const { user } = useSelector(
        (state) => state.user,
    );
    const { groupMessage } = useSelector(
        (state) => state.groupMessage
    );
    const [recentGroups, setRecentGroups] = useState([]);
    const [users, setUsers] = useState([]);
    const navigate = useNavigate();
    const [query, setQuery] = useState("");
    const secretKey = "0123456789abcdef0123456789abcdef";
    const iv = "abcdef9876543210abcdef9876543210";
    const dispatch = useDispatch();
    const [chooseMember, setChooseMember] = useState(false);
    const [friends, setFriends] = useState();
    const [selectedMembers, setSelectedMembers] = useState([]);

    useEffect(() => {
        if (!user) return;
        const { _id, fullName, userName, avatar, about } = user;
        console.log("Users", _id, fullName, userName, avatar, about);

        setUserId(_id);
        setAvatar(avatar);
        setFullName(fullName);
        setAbout(about);
    }, [user]);

    useEffect(() => {
        console.log("UserIDS", userId);
    }, [userId]);

    const fetchGroups = debounce(async (searchText) => {
        if (!searchText.trim() || !userId) {
            setUsers([]);
            return;
        }
        try {
            const response = await userAPI.searchGroups({ searchText, userId });

            console.log("Res", response);
            setUsers(response.data);
        } catch (error) {
            console.error("Error fetching users:", error);
        }
    }, 300);

    const handleMemberSelect = (userId) => {
        setSelectedMembers((prev) => {
            if (prev.includes(userId)) {
                // Already selected → remove
                return prev.filter((id) => id !== userId);
            }
            // Not selected → add
            return [...prev, userId];
        });
    };

    const handleSelectMember = async () => {
        try {
            // if (selectedMembers.length === 0) {
            //     return;
            // }
            setChooseMember(false);
            setGroupDetails(true);
        } catch (error) {
            console.error("Create group error:", error);
        }
    };

    const handleCreateGroup = async () => {
        if (!groupName.trim()) return;

        const formData = new FormData();

        formData.append("userId", userId);
        formData.append("name", groupName.trim());
        formData.append("bio", groupBio.trim());
        formData.append("subject", groupSubject.trim());

        if (groupAvatar) {
            formData.append("groupAvatar", groupAvatar);
        }

        const members = [...new Set([userId, ...selectedMembers])];

        members.forEach((memberId) => {
            formData.append("members", memberId);
        });
        for (const [key, value] of formData.entries()) {
            console.log("Formdata", key, value);
        } console.log("GDWORK");

        try {
            console.log("GDWORK");
            const response = await groupAPI.createGroups(formData);

            if (response.data) {
                console.log(response.data);
            }
        } catch (error) {
            console.error("Create group error:", error);
        }
    };

    const fetchGroupUser = async () => {

        const friends = await userAPI.searchGroupUser(userId);

        setFriends(friends?.data);
    }

    const newGroup = () => {
        setGroupDetails(true);
        setChooseMember(true);
        fetchGroupUser();
    }

    useEffect(() => {
        if (groupMessage && group?.length > 0) {
            setGroup((prevGroups) =>
                prevGroups.map((item) =>
                    String(item._id) === String(groupMessage._id)
                        ? { ...item, ...groupMessage }
                        : item
                )
            );
        }
    }, [groupMessage]);

    useEffect(() => {

        const fetchGroups = async (userId) => {
            console.log("UserID", userId);

            const groups = await groupAPI.fetchGroups(userId);
            console.log("Works12", groups);
            setGroup(groups?.data);
        }

        if (userId) {
            fetchGroups(userId);
        }

    }, [userId])

    useEffect(() => {
        console.log("Groupsxc", group);
    }, [group]);

    const handleSelectGroup = (group) => {

        const groupName = group?.name.replace(/\s+/g, "");

        dispatch(setGroupMessage(group))

        setTimeout(() => {
            navigate(`/layout/groupChat/${groupName}`);
        }, 300);

        setQuery("");
    }

    return (
        <div className="font-sans flex h-full min-h-0 flex-col overflow-hidden px-3 pt-5">
            {/* Searchbar */}
            <div className="relative mx-3 mt-5 flex shrink-0 justify-center">
                <AiOutlineSearch
                    size={18}
                    className="absolute left-[1rem] top-1/2 -translate-y-1/2 transition-colors duration-200"
                    style={{ color: 'rgba(61,77,183,0.4)' }}
                />
                <input
                    type="text"
                    value={query}
                    placeholder="Search or start a new chat"
                    onChange={(e) => {
                        setQuery(e.target.value);
                        fetchGroups(e.target.value);
                    }}
                    className="w-full h-[42px] rounded-2xl pl-[2.6rem] pr-4 text-[13.5px] outline-none transition-all duration-200"
                    style={{
                        background: 'rgba(61,77,183,0.06)',
                        border: '1.5px solid rgba(61,77,183,0.12)',
                        color: '#1a1a2e',
                        fontFamily: "'DM Sans', sans-serif",
                    }}
                    onFocus={(e) => {
                        e.target.style.borderColor = '#3D4DB7';
                        e.target.style.background = '#ffffff';
                        e.target.style.boxShadow = '0 0 0 3px rgba(61,77,183,0.10)';
                        e.target.previousSibling.style.color = '#3D4DB7';
                    }}
                    onBlur={(e) => {
                        e.target.style.borderColor = 'rgba(61,77,183,0.12)';
                        e.target.style.background = 'rgba(61,77,183,0.06)';
                        e.target.style.boxShadow = 'none';
                        e.target.previousSibling.style.color = 'rgba(61,77,183,0.4)';
                    }}
                />
            </div>

            {/* Create New Group */}
            <div className="mt-4 shrink-0 px-3">
                <button
                    type="button"
                    onClick={newGroup}
                    className="flex h-[42px] w-full items-center justify-center gap-2 rounded-2xl border border-[rgba(61,77,183,0.12)]
                           bg-[rgba(61,77,183,0.07)] px-4 text-[13px] font-semibold text-[#3D4DB7] transition-all duration-200
                           hover:border-[#3D4DB7] hover:bg-[#3D4DB7] hover:text-white hover:shadow-[0_4px_12px_rgba(61,77,183,0.18)]
                           active:scale-[0.98]">
                    <span className="text-[18px] font-normal leading-none">+</span>
                    <span>Create New Group</span>
                </button>
            </div>

            {/* ===== Single scroll area (baki sob kichu eikhane) ===== */}
            <div
                className="mt-2 min-h-0 flex-1 overflow-y-auto pb-4"
                style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(61,77,183,0.25) transparent" }}
            >
                {/* Step 1: Select members */}
                {chooseMember && (
                    <div className="mt-4 px-3">
                        <ul className="flex flex-col gap-1">
                            {friends?.map((friend) => {
                                const isSelected = selectedMembers.includes(friend._id);

                                return (
                                    <li
                                        key={friend._id}
                                        onClick={() => handleMemberSelect(friend._id)}
                                        className={`flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 transition-all duration-200
                                        ${isSelected
                                                ? "bg-[rgba(61,77,183,0.10)]"
                                                : "hover:bg-[rgba(61,77,183,0.07)]"
                                            }`}
                                    >
                                        <img
                                            src={friend?.avatar}
                                            alt={friend?.fullName}
                                            className="h-10 w-10 flex-shrink-0 rounded-full object-cover"
                                            style={{ border: "2px solid rgba(61,77,183,0.15)" }}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-[14px] font-semibold text-[#1a1a2e]">
                                                {friend?.fullName}
                                            </p>
                                            <p className="mt-0.5 truncate text-[12px] text-[#9090a8]">
                                                @{friend?.userName}
                                            </p>
                                        </div>
                                        <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={() => handleMemberSelect(friend._id)}
                                            onClick={(e) => e.stopPropagation()}
                                            className="h-4 w-4 cursor-pointer accent-[#3D4DB7]"
                                        />
                                    </li>
                                );
                            })}
                        </ul>

                        <button
                            type="button"
                            onClick={handleSelectMember}
                            className="mt-4 flex h-[42px] w-full items-center justify-center gap-2 rounded-2xl bg-[#3D4DB7] text-[13px]
                                   font-semibold text-white shadow-[0_4px_12px_rgba(61,77,183,0.18)] transition-all duration-200
                                   hover:bg-[#3342a3] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Create Group
                        </button>
                    </div>
                )}

                {/* Step 2: Group details form */}
                {groupDetails && (
                    <div className="mt-5 px-4">
                        <div className="mb-5">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.10em] text-[#b0b0c8]">
                                Group Details
                            </p>
                            <p className="mt-1 text-[12px] text-[#9090a8]">
                                Add some details about your new group
                            </p>
                        </div>

                        {/* Group Avatar */}
                        <div className="mb-6 flex flex-col items-center">
                            <label
                                htmlFor="group-avatar"
                                className="relative flex h-[82px] w-[82px] cursor-pointer items-center justify-center overflow-hidden
                                       rounded-full border-2 border-[rgba(61,77,183,0.15)] bg-[rgba(61,77,183,0.08)]
                                       transition-all duration-200 hover:border-[#3D4DB7]"
                            >
                                {groupAvatar ? (
                                    <img
                                        src={URL.createObjectURL(groupAvatar)}
                                        alt="Group"
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <div className="flex flex-col items-center">
                                        <span className="text-[25px] text-[#3D4DB7]">+</span>
                                        <span className="text-[10px] font-medium text-[#9090a8]">Add photo</span>
                                    </div>
                                )}
                                <input
                                    id="group-avatar"
                                    type="file"
                                    accept="image/*"
                                    hidden
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) setGroupAvatar(file);
                                    }}
                                />
                            </label>
                            <p className="mt-2 text-[11px] text-[#b0b0c8]">Group photo</p>
                        </div>

                        {/* Group Name */}
                        <div className="mb-4">
                            <label className="mb-1.5 block text-[12px] font-semibold text-[#1a1a2e]">
                                Group Name
                            </label>
                            <input
                                type="text"
                                value={groupName}
                                onChange={(e) => setGroupName(e.target.value)}
                                placeholder="Enter group name"
                                maxLength={50}
                                className="h-[42px] w-full rounded-2xl border-[1.5px] border-[rgba(61,77,183,0.12)] bg-[rgba(61,77,183,0.06)] px-4
                                       text-[13.5px] text-[#1a1a2e] outline-none transition-all duration-200 placeholder:text-[#b0b0c8]
                                       focus:border-[#3D4DB7] focus:bg-white focus:shadow-[0_0_0_3px_rgba(61,77,183,0.10)]"
                            />
                        </div>

                        {/* Bio */}
                        <div className="mb-4">
                            <label className="mb-1.5 block text-[12px] font-semibold text-[#1a1a2e]">Bio</label>
                            <textarea
                                value={groupBio}
                                onChange={(e) => setGroupBio(e.target.value)}
                                placeholder="Tell something about this group..."
                                maxLength={150}
                                rows={3}
                                className="w-full resize-none rounded-2xl border-[1.5px] border-[rgba(61,77,183,0.12)] bg-[rgba(61,77,183,0.06)] px-4 py-3
                                       text-[13.5px] text-[#1a1a2e] outline-none transition-all duration-200 placeholder:text-[#b0b0c8]
                                       focus:border-[#3D4DB7] focus:bg-white focus:shadow-[0_0_0_3px_rgba(61,77,183,0.10)]"
                            />
                        </div>

                        {/* Subject */}
                        <div className="mb-5">
                            <label className="mb-1.5 block text-[12px] font-semibold text-[#1a1a2e]">Subject</label>
                            <input
                                type="text"
                                value={groupSubject}
                                onChange={(e) => setGroupSubject(e.target.value)}
                                placeholder="e.g. Project, Gaming, Friends..."
                                maxLength={50}
                                className="h-[42px] w-full rounded-2xl border-[1.5px] border-[rgba(61,77,183,0.12)] bg-[rgba(61,77,183,0.06)] px-4
                                       text-[13.5px] text-[#1a1a2e] outline-none transition-all duration-200 placeholder:text-[#b0b0c8]
                                       focus:border-[#3D4DB7] focus:bg-white focus:shadow-[0_0_0_3px_rgba(61,77,183,0.10)]"
                            />
                        </div>

                        <button
                            type="button"
                            disabled={!groupName.trim()}
                            onClick={handleCreateGroup}
                            className="flex h-[42px] w-full items-center justify-center gap-2 rounded-2xl bg-[#3D4DB7] text-[13px] font-semibold
                                   text-white shadow-[0_4px_12px_rgba(61,77,183,0.18)] transition-all duration-200 hover:bg-[#3342a3]
                                   active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#3D4DB7]"
                        >
                            Create Group
                        </button>
                    </div>
                )}

                {/* Section label */}
                <div className="mb-2 mt-5 px-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.10em] text-[#b0b0c8]">
                        Recent
                    </p>
                </div>

                {/* Group list (ager moto nijer scroll nei, parent e scroll hoy) */}
                {group?.length > 0 ? (
                    <ul className="flex flex-col gap-0.5 px-2">
                        {group.map((item) => (
                            <li
                                key={item._id}
                                className="relative flex cursor-pointer gap-3 rounded-2xl px-3 py-2.5 transition-all duration-200 hover:bg-[rgba(61,77,183,0.07)]"
                                onClick={() => handleSelectGroup(item)}
                            >
                                <div className="relative flex-shrink-0">
                                    <img
                                        src={item?.avatar}
                                        alt={item?.name}
                                        className="h-[44px] w-[44px] rounded-full object-cover"
                                        style={{ border: "2px solid rgba(61,77,183,0.15)" }}
                                    />
                                </div>

                                <div className="flex min-w-0 flex-1 flex-col justify-center">
                                    <p className="truncate text-[14px] font-semibold leading-snug text-[#1a1a2e]">
                                        {item?.name}
                                    </p>
                                    <p className="mt-0.5 truncate text-[12.5px] text-[#9090a8]">
                                        {item?.lastMessage?.textSms || ""}
                                    </p>
                                </div>

                                <div className="flex flex-shrink-0 items-center self-center">
                                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                                        <path
                                            d="M5 3.5L8.5 7L5 10.5"
                                            stroke="rgba(61,77,183,0.25)"
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className="flex flex-col items-center justify-center gap-3 py-12">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[rgba(61,77,183,0.08)]">
                            <AiOutlineSearch size={22} style={{ color: 'rgba(61,77,183,0.4)' }} />
                        </div>
                        <p className="text-center text-[13px] text-[#b0b0c8]">
                            No groups yet.<br />Create one to start chatting.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

export default GroupSearch;