import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { AiOutlineVideoCamera, AiOutlinePhone } from "react-icons/ai";
import { FiCopy, FiStar, FiTrash2, FiPaperclip, FiSend, FiX, FiInfo, FiImage, FiEdit2, FiLogOut, FiFolder, } from "react-icons/fi";
import { IoArrowBack } from "react-icons/io5";
import { BsThreeDotsVertical } from "react-icons/bs";
import { FaUserPlus } from "react-icons/fa";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import socket from "../../sockets/socket.js";
import { v4 as uuidv4 } from "uuid";
import MediaComponent from "./mediaComponent.jsx";
import LinksComponent from "./linksComponent.jsx";
import FilesComponent from "./filesComponent.jsx";
import MembersComponent from "./membersComponent.jsx";
import { useDispatch } from "react-redux";
import { groupAPI, userAPI } from "../../api/api.js";
import { setGroupMessage } from "../../features/groupMessageSlice.js";

const formatTime = (date) =>
  date
    ? new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "";

/* ================= MAIN PAGE ================= */
const GroupChatPage = () => {

  const { groupMessage } = useSelector((state) => state.groupMessage);
  const { user } = useSelector((state) => state.user);
  const membersRef = useRef(null);
  const group = groupMessage || {};

  const myId = user?._id || user?.user?._id;
  const myName = user?.fullName || user?.user?.fullName || "You";
  const memberCount = group.members?.length || 0;

  /*
    message shape:
    { _id, senderId, senderName, senderAvatar, message, fileURL, fileType, fileName, createdAt, starred, failed }
  */
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);

  // group details panel
  const [groupDetails, setGroupDetails] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");
  const [isZoomed, setIsZoomed] = useState(false);
  const [menuAnimation, setMenuAnimation] = useState(true);

  // message context menu + delete
  const [contextMenu, setContextMenu] = useState({ show: false, x: 0, y: 0, msg: null });
  const [delFunc, setDelFunc] = useState(false);
  const [delIsMine, setDelIsMine] = useState(false);
  const [delTarget, setDelTarget] = useState(null);

  // group settings (three dot) menu
  const [groupSettings, setGroupSettings] = useState({ show: false, x: 0, y: 0 });
  const [confirmAction, setConfirmAction] = useState(null); // "delete" | "exit" | null
  const [editGroup, setEditGroup] = useState({ show: false, name: "", subject: "", bio: "" });
  const [avatarOverride, setAvatarOverride] = useState(null);

  const animTimer = useRef(null);
  const chatContainerRef = useRef(null);
  const messageInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const detailsRef = useRef(null);
  const contextRef = useRef(null);
  const settingsRef = useRef(null);
  const settingsBtnRef = useRef(null);
  const photoInputRef = useRef(null);

  const groupAvatar = avatarOverride || group.avatar;
  const creatorId = String(group.createdBy?._id || group.createdBy || "");
  const isAdmin = !!creatorId && creatorId === String(myId);

  const dispatch = useDispatch();
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);

  const [members, setMembers] = useState([]);
  const [addMemberMenu, setAddMemberMenu] = useState({
    show: false,
    x: 0,
    y: 0,
  });
  const [chooseMember, setChooseMember] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState([]);

  const addMemberRef = useRef(null);
  const [groupPhoto, setGroupPhoto] = useState(null);

  useEffect(() => {
    setMembers(group.members);
  }, [group]);

  /* ---------- auto scroll ---------- */
  useEffect(() => {
    const el = chatContainerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  /* ---------- details panel: bairey click korle bondho ---------- */
  useEffect(() => {
    const handler = (e) => {
      if (isZoomed) return;
      if (detailsRef.current && !detailsRef.current.contains(e.target)) {
        setGroupDetails(false);
      }
    };

    if (groupDetails) document.addEventListener("mousedown", handler);

    return () => document.removeEventListener("mousedown", handler);
  }, [groupDetails, isZoomed]);

  /* ---------- message context menu: bairey click korle bondho ---------- */
  useEffect(() => {
    if (!contextMenu.show) return;
    const handler = (e) => {
      if (contextRef.current && !contextRef.current.contains(e.target)) {
        setContextMenu((p) => ({ ...p, show: false }));
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [contextMenu.show]);

  /* ---------- group settings menu: bairey click korle bondho (button nijeke bad) ---------- */
  useEffect(() => {
    if (!groupSettings.show) return;
    const handler = (e) => {
      if (settingsRef.current?.contains(e.target)) return;
      if (settingsBtnRef.current?.contains(e.target)) return;
      setGroupSettings((p) => ({ ...p, show: false }));
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [groupSettings.show]);

  useEffect(() => () => clearTimeout(animTimer.current), []);

  /* ---------- details panel kholar common function ---------- */
  const openDetails = (section = "overview") => {
    setActiveSection(section);
    setGroupDetails(true);
    setMenuAnimation(false);

    clearTimeout(animTimer.current);
    animTimer.current = setTimeout(() => setMenuAnimation(true), 300);
  };

  // header click / right click
  const openProfileContext = (e) => {
    e.preventDefault();
    openDetails("overview");
  };

  /* ---------- group settings (three dot) ---------- */
  const closeGroupSettings = () => setGroupSettings((p) => ({ ...p, show: false }));

  const openGroupSettings = (e) => {
    e.preventDefault();
    e.stopPropagation(); // header click e details panel na khule

    // dubar click korle bondho
    if (groupSettings.show) return closeGroupSettings();

    const menuW = 208;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.right - menuW, window.innerWidth - menuW - 8));
    const y = rect.bottom + 8;

    setGroupSettings({ show: true, x, y });
  };

  const handleGroupPhotoChange = async (e) => {

    setGroupSettings(false);

    const groupPhoto = e.target.files[0];
    const formData = new FormData();

    formData.append("groupId", group._id);
    if (groupPhoto) formData.append("groupPhoto", groupPhoto);

    const response = await groupAPI.updateGroupPhoto(formData);
    dispatch(setGroupMessage(response?.data));
  };

  const openEditGroup = () =>
    setEditGroup({
      show: true,
      name: group.name || "",
      subject: group.subject || "",
      bio: group.bio || "",
    });

  const handleSaveGroupInfo = async () => {
    // TODO: backend e update koro (name, subject, bio = editGroup.*)
    const response = await groupAPI.updateGroupDetails({ groupId: group._id, editGroup });
    console.log("GroupDeres", response);

    dispatch(setGroupMessage(response?.data?.group))
    setEditGroup((p) => ({ ...p, show: false }));
  };

  const handleConfirmAction = () => {
    if (confirmAction === "delete") {
      // TODO: delete group API, tarpor chat list e navigate koro
    } else if (confirmAction === "exit") {
      // TODO: exit group API, tarpor chat list e navigate koro
    }
    setConfirmAction(null);
  };

  const settingsItems = [
    { icon: FiInfo, label: "Group info", fn: () => openDetails("overview") },
    { icon: FiImage, label: "Change group photo", fn: () => photoInputRef.current?.click() },
    { icon: FiEdit2, label: "Edit group details", fn: openEditGroup },
    { icon: FaUserPlus, label: "Add members", fn: () => openDetails("members") },
    { icon: FiFolder, label: "Media, links & files", fn: () => openDetails("media") },
    { divider: true },
    { icon: FiLogOut, label: "Exit group", danger: true, fn: () => setConfirmAction("exit") },
    ...(isAdmin
      ? [
        {
          icon: FiTrash2,
          label: "Delete group",
          danger: true,
          fn: () => setConfirmAction("delete"),
        },
      ]
      : []),
  ];

  /* ---------- message context menu / star / copy / delete ---------- */
  const closeContextMenu = () => setContextMenu((p) => ({ ...p, show: false }));

  const openContextMenu = (msg, e) => {
    e.preventDefault();

    const menuW = 190;
    const menuH = 150;
    const x = Math.min(e.clientX, window.innerWidth - menuW - 8);
    const y = Math.min(e.clientY, window.innerHeight - menuH - 8);

    setContextMenu({ show: true, x, y, msg });
  };

  const handleStar = (id) =>
    setMessages((prev) => prev.map((m) => (m._id === id ? { ...m, starred: !m.starred } : m)));

  const copyFunction = () => {
    if (!contextMenu.msg) return;
    navigator.clipboard.writeText(contextMenu.msg.message || "");
    closeContextMenu();
  };

  const starFunction = () => {
    if (!contextMenu.msg) return;
    handleStar(contextMenu.msg._id);
    closeContextMenu();
  };

  const deleteFunction = () => {
    if (!contextMenu.msg) return;
    setDelTarget(contextMenu.msg);
    setDelIsMine(String(contextMenu.msg.senderId) === String(myId));
    setDelFunc(true);
    closeContextMenu();
  };

  const Delete = (type) => {
    if (!delTarget) return;
    // type: "You" (everyone) | "Me" | "Me1"
    socket.emit("delete groupMessage", {
      groupId: group._id,
      identifier: delTarget._id,
      type,
    });
    setMessages((prev) => prev.filter((m) => m._id !== delTarget._id));
    setDelFunc(false);
    setDelTarget(null);
  };

  /* ---------- input handlers ---------- */
  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    setFile(selectedFile);
    setFilePreview(URL.createObjectURL(selectedFile));
  };

  const clearFile = () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
    setFile(null);
    setFilePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleChange = (e) => {
    setMessage(e.target.value);
    e.target.style.height = "42px";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
  };

  /* ================= HELPERS ================= */

  // id diye member r name/avatar ber kore
  const getMember = (id) => {
    const m = (group.members || []).find(
      (x) => String(typeof x === "string" ? x : x._id || x.id) === String(id),
    );
    return m && typeof m === "object" ? m : null;
  };

  // file ke UI r fileURL e convert kore (live buffer ba stored base64, duto-i)
  const buildFile = (data) => {
    const { file: f, buf, fileType, fileName } = data;

    if (f?.fileData && f?.fileType) {
      return {
        fileURL: `data:${f.fileType};base64,${f.fileData}`,
        fileType: f.fileType,
        fileName: f.fileName || null,
      };
    }

    if (buf) {
      const blob = new Blob([new Uint8Array(buf)], { type: fileType });
      return { fileURL: URL.createObjectURL(blob), fileType, fileName: fileName || null };
    }

    return { fileURL: null, fileType: null, fileName: null };
  };

  // server theke asha data ke UI message e convert kore
  const toUiMessage = (data) => {
    const sender = getMember(data.senderId);
    const mine = String(data.senderId) === String(myId);

    return {
      _id: data.identifier,
      senderId: data.senderId,
      senderName: mine
        ? myName
        : sender?.fullName ||
        sender?.name ||
        data.fullName ||
        `User ${String(data.senderId).slice(-4)}`,
      senderAvatar: sender?.avatar || data.senderAvatar || null,
      message: data.sms,
      ...buildFile(data),
      createdAt: data.createdAt || new Date().toISOString(),
      starred: false,
    };
  };

  /* ================= SOCKET LISTENERS ================= */
  // 1. Group change hole purono message muche dao
  useEffect(() => {
    setMessages([]);
  }, [group._id]);

  // 2. Purono (stored) message listener
  useEffect(() => {
    if (!group._id) return;

    const handleStoredGroupMessages = (list) => {
      const loaded = (list || []).map(toUiMessage);

      // live message age ese thakle merge koro, duplicate bad dao
      setMessages((prev) => {
        const ids = new Set(loaded.map((m) => m._id));
        const live = prev.filter((m) => !ids.has(m._id));
        return [...loaded, ...live];
      });
    };

    socket.on("stored groupMessages", handleStoredGroupMessages);

    return () => {
      socket.off("stored groupMessages", handleStoredGroupMessages);
    };
  }, [group._id, group.members, myId, myName]);

  // 3. Notun (live) message listener
  useEffect(() => {
    if (!group._id) return;

    const handleReceiveGroupMessage = (data) => {
      // onno group er message ashle ignore
      if (data.groupId && String(data.groupId) !== String(group._id)) return;

      setMessages((prev) => {
        // duplicate thakle skip
        if (prev.some((m) => m._id === data.identifier)) return prev;
        return [...prev, toUiMessage(data)];
      });
    };

    socket.on("receive groupMessage", handleReceiveGroupMessage);

    return () => {
      socket.off("receive groupMessage", handleReceiveGroupMessage);
    };
  }, [group._id, group.members, myId, myName]);

  // 4. Onno member "delete for everyone" korle
  useEffect(() => {
    if (!group._id) return;

    const handleDeleted = (identifier) =>
      setMessages((prev) => prev.filter((m) => m._id !== identifier));

    socket.on("delete groupMessage", handleDeleted);
    return () => {
      socket.off("delete groupMessage", handleDeleted);
    };
  }, [group._id]);

  // 5. Server theke error (jemon: member na hole)
  useEffect(() => {
    const handleGroupError = (err) => console.error("Group error:", err?.message);

    socket.on("group error", handleGroupError);

    return () => {
      socket.off("group error", handleGroupError);
    };
  }, []);

  // 6. Join: shob listener-er PORE. Reconnect hole abar join
  useEffect(() => {
    if (!group._id || !myId) return;

    const join = () => socket.emit("join group", { groupId: group._id, userId: myId });

    join();
    socket.io.on("reconnect", join);

    return () => {
      socket.io.off("reconnect", join);
      socket.emit("leave group", { groupId: group._id });
    };
  }, [group._id, myId]);

  /* ================= SEND MESSAGE ================= */
  const sendMessage = async () => {
    if (!message.trim() && !file) return;
    if (!group._id) return;

    let fileBuffer, fileType, fileName, fileURL;

    if (file) {
      fileBuffer = await file.arrayBuffer();
      fileName = file.name;
      fileType = file.type;
      fileURL = URL.createObjectURL(
        new Blob([new Uint8Array(fileBuffer)], { type: fileType }),
      );
    }

    const identifier = uuidv4();

    const sendItem = {
      groupId: group._id,
      senderId: myId,
      fullName: myName,
      senderAvatar: user?.avatar,
      identifier,
      sms: message,
      fileName,
      fileType,
      fileBuffer,
    };

    // nijer screen e sathe sathe dekhao
    setMessages((prev) => [
      ...prev,
      {
        _id: identifier,
        senderId: myId,
        senderName: myName,
        message,
        fileName,
        fileType,
        fileURL,
        createdAt: new Date().toISOString(),
        starred: false,
        failed: false,
      },
    ]);

    // ack diye jani server e save hoyeche kina
    socket.emit("send groupMessage", sendItem, (res) => {
      if (!res?.ok) {
        setMessages((prev) =>
          prev.map((m) => (m._id === identifier ? { ...m, failed: true } : m)),
        );
      }
    });

    setMessage("");
    setFile(null);
    setFilePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (messageInputRef.current) messageInputRef.current.style.height = "42px";
  };

  const sidebarItems = [
    { key: "overview", label: "Overview" },
    { key: "media", label: "Media" },
    { key: "links", label: "Links" },
    { key: "files", label: "Files" },
    { key: "members", label: "Members" },
  ];

  // Convert member object or ID into string ID
  const getMemberId = (member) => {
    if (!member) return "";

    return String(
      typeof member === "string"
        ? member
        : member._id || member.id || ""
    );
  };

  const handleAddMembers = async (event) => {

    const rect = event.target.getBoundingClientRect();

    let positionX = rect.left - 20;
    let positionY = rect.top;

    const menuHeight = 265; // Approximate height of context menu
    const menuWidth = 268; // Approximate width of context menu
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    // Adjust vertically if overflowing bottom
    if (rect.top + menuHeight > viewportHeight) {
      positionY = rect.top - menuHeight;
    }
    // Adjust horizontally if overflowing right
    if (rect.left + menuWidth > viewportWidth) {
      positionX = rect.right - menuWidth;
    }

    setAddMemberMenu({
      show: true,
      x: positionX,
      y: positionY,
    });
    setMenuAnimation(false);
    setTimeout(() => setMenuAnimation(true), 300);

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

  // useeffect for contextMenu
  useEffect(() => {

    const handleClickOutside = (event) => {
      if (addMemberRef.current && !addMemberRef.current.contains(event.target)) {
        closeAddMembersMenu();
      }
    };

    if (addMemberMenu.show) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [addMemberMenu.show]);

  // close context menu
  const closeAddMembersMenu = () => {
    setChooseMember(false)
    setAddMemberMenu({
      show: false,
      x: 0,
      y: 0,
    });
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
      const response = await groupAPI.updateGroup({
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

  const handleExit = async () => {
    const response = await groupAPI.exitGroup({ groupId: group._id, userId: user._id });

    if (response?.message === "User removed from group successfully") {
      setMessages((prev) => [
        ...prev,
        {
          senderId: "system",
          senderName: "System",
          message: "You left this group. You are no longer a member of this group.",
          fileName: null,
          fileType: null,
          fileURL: null,
          createdAt: new Date().toISOString(),
          starred: false,
          failed: false,
        },
      ]);
    }
  };

  return (
    <div className="relative z-10 mt-[0.7rem] flex min-h-screen w-full flex-col items-center justify-between bg-[#f0f1f8] pl-[0.9rem] pr-[0.9rem]">
      {/* ─── Header / Group bar ─── */}
      <div
        className="sticky top-0 z-30 flex h-[4.5rem] w-full cursor-pointer items-center justify-between rounded-xl border border-[#d6d8ef] bg-white px-3"
        onClick={openProfileContext}
        onContextMenu={openProfileContext}
      >
        <div className="flex items-center gap-3">
          <button
            className="rounded-full p-2 text-[#9090a8] hover:bg-[#eef0fb] md:hidden"
            onClick={(e) => {
              e.stopPropagation();
              window.history.back();
            }}
          >
            <IoArrowBack size={20} />
          </button>

          <img
            src={groupAvatar}
            alt=""
            className="h-11 w-11 rounded-full border border-[#d6d8ef] object-cover"
          />
          <div className="flex flex-col justify-center">
            <h2 className="text-[0.95rem] font-semibold leading-tight text-[#1a1a2e]">
              {group.name || "Group"}
            </h2>
            <p className="flex items-center gap-1 text-xs font-medium text-[#9090a8]">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#9090a8]" />
              {memberCount} {memberCount === 1 ? "member" : "members"}
              {group.subject ? ` • ${group.subject}` : ""}
            </p>
          </div>
        </div>

        <div className="flex gap-[1rem]">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#d6d8ef] bg-[#eef0fb] text-[#3D4DB7] transition-colors hover:border-[#3D4DB7] hover:bg-[#3D4DB7] hover:text-white"
            onClick={(e) => {
              e.stopPropagation();
              alert("Video call feature will be available within one week");
            }}
          >
            <AiOutlineVideoCamera size={20} />
          </div>
          <div
            ref={settingsBtnRef}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#d6d8ef] bg-[#eef0fb] text-[#3D4DB7] transition-colors hover:border-[#3D4DB7] hover:bg-[#3D4DB7] hover:text-white"
            onClick={openGroupSettings}
            onContextMenu={openGroupSettings}
          >
            <BsThreeDotsVertical size={20} />
          </div>
        </div>
      </div>

      {/* ─── Group Details Panel ─── */}
      {groupDetails && (
        <div
          ref={detailsRef}
          className={`absolute z-40 mt-[4rem] h-[29rem] w-[30rem] max-w-[95vw] overflow-hidden rounded-2xl border border-[#d6d8ef] shadow-2xl transition-all duration-300 ${menuAnimation ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"
            }`}
        >
          <div className="flex h-full">
            {/* Left sidebar */}
            <div className="flex w-[8rem] flex-col gap-3 border-r border-[#d6d8ef] bg-[#eef0fb] pl-4 pt-4">
              {sidebarItems.map(({ key, label }) => (
                <div
                  key={key}
                  onClick={() => setActiveSection(key)}
                  className={`mr-2 cursor-pointer rounded-lg px-2 py-1 text-sm transition-colors hover:bg-[#d6d8ef] hover:text-[#3D4DB7] ${activeSection === key
                    ? "bg-[#d6d8ef] font-medium text-[#3D4DB7]"
                    : "text-[#9090a8]"
                    }`}
                >
                  {label}
                </div>
              ))}
            </div>

            {/* Right content */}
            <div className="flex-1 overflow-y-auto bg-white">
              {activeSection === "overview" && (
                <div>
                  <div className="flex flex-col items-center overflow-hidden rounded-lg p-4">
                    {/* Group Picture */}
                    <div
                      className={
                        isZoomed
                          ? "fixed inset-0 z-50 flex items-center justify-center bg-black"
                          : "relative h-28 w-28"
                      }
                    >
                      {isZoomed && (
                        <div
                          className="absolute left-7 top-7 z-50 cursor-pointer text-white"
                          onClick={() => setIsZoomed(false)}
                        >
                          <IoArrowBack size={24} />
                        </div>
                      )}

                      {isZoomed ? (
                        <TransformWrapper
                          initialScale={1}
                          wheel={{ step: 0.1 }}
                          pinch={{ step: 5 }}
                          doubleClick={{ disabled: true }}
                        >
                          <TransformComponent>
                            <img
                              src={groupAvatar}
                              alt="group"
                              className="h-[95vh] w-[48vw] object-contain"
                            />
                          </TransformComponent>
                        </TransformWrapper>
                      ) : (
                        <img
                          src={groupAvatar}
                          alt=""
                          onClick={() => setIsZoomed(true)}
                          className="absolute h-28 w-28 cursor-pointer rounded-full object-cover ring-2 ring-[#3D4DB7]/30"
                        />
                      )}
                    </div>

                    {/* Name + members badge */}
                    <div className="mt-4 flex items-center gap-2">
                      <h2 className="text-xl font-bold text-[#1a1a2e]">{group.name}</h2>
                      <span className="rounded-full bg-[#eef0fb] px-2 py-0.5 text-xs font-medium text-[#9090a8]">
                        👥 {memberCount}
                      </span>
                    </div>

                    {/* Action buttons */}
                    <div className="flex w-full justify-center gap-4 py-5">
                      <div className="flex h-[4.5rem] w-[7rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] text-[#9090a8] transition-colors hover:border-[#3D4DB7] hover:text-[#3D4DB7]">
                        <AiOutlineVideoCamera size={22} />
                        <p className="text-xs">Video</p>
                      </div>
                      <div className="flex h-[4.5rem] w-[7rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] text-[#9090a8] transition-colors hover:border-[#3D4DB7] hover:text-[#3D4DB7]">
                        <AiOutlinePhone size={22} className="rotate-90" />
                        <p className="text-xs">Audio</p>
                      </div>
                    </div>
                  </div>

                  {group.subject && (
                    <div className="mb-4 px-4">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">
                        Subject
                      </p>
                      <p className="text-sm text-[#1a1a2e]">{group.subject}</p>
                    </div>
                  )}

                  <div className="mb-4 px-4">
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">
                      About
                    </p>
                    <p className="text-sm text-[#1a1a2e]">{group.bio || "No description"}</p>
                  </div>

                  <div className="mb-4 px-4">
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">
                      Created
                    </p>
                    <p className="text-sm text-[#1a1a2e]">
                      {group.createdAt ? new Date(group.createdAt).toLocaleDateString() : "-"}
                    </p>
                  </div>

                  <div className="mb-4 flex justify-between gap-3 px-4">
                    <button
                      onClick={() => setConfirmAction("exit")}
                      className="flex-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2 text-sm text-[#9090a8] transition-colors hover:border-red-400/60 hover:text-red-400"
                    >
                      Exit group
                    </button>
                    <button className="flex-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2 text-sm text-[#9090a8] transition-colors hover:border-[#3D4DB7]/60 hover:text-[#3D4DB7]">
                      Report group
                    </button>
                  </div>
                </div>
              )}
              {activeSection === "media" && (
                <MediaComponent messages={messages} onOpen={setSelectedImage} />
              )}
              {activeSection === "links" && <LinksComponent messages={messages} />}
              {activeSection === "files" && <FilesComponent messages={messages} />}
              {activeSection === "members" && (
                <MembersComponent
                  groupId={group._id}
                  members={group.members}
                  createdBy={group.createdBy}
                  myId={myId}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── Message Section ─── */}
      <div className="w-full flex-1 bg-cover bg-center">
        <div className="flex w-full flex-col">
          {/* Chat messages */}
          <div
            ref={chatContainerRef}
            className="custom-scrollbar max-h-[82.5vh] min-h-[72vh] overflow-y-auto bg-transparent p-4 lg:max-h-[77vh]"
          >
            {messages.length === 0 && (
              <div className="flex h-[60vh] flex-col items-center justify-center text-center text-[#9090a8]">
                <p className="text-sm">No messages yet</p>
                <p className="text-xs">Say hi to {group.name || "the group"} 👋</p>
              </div>
            )}

            {messages.map((msg) => {
              const isMine = String(msg.senderId) === String(myId);

              const isSystemMessage =
                msg.message === "You left this group. You are no longer a member of this group.";

              return (
                <div
                  key={msg._id}
                  className={`mb-[0.5rem] flex w-full ${isSystemMessage
                    ? "justify-center"
                    : isMine
                      ? "justify-end"
                      : "justify-start"
                    }`}
                >
                  <div
                    className={`relative flex flex-col ${isSystemMessage
                      ? "items-center"
                      : isMine
                        ? "items-end"
                        : "items-start"
                      }`}
                    onContextMenu={(e) => openContextMenu(msg, e)}
                    style={{
                      width: "fit-content",
                      maxWidth: isSystemMessage ? "100%" : "60%",
                    }}
                  >
                    {!isMine && !isSystemMessage && (
                      <span className="mb-0.5 ml-1 text-xs font-medium text-[#3D4DB7]">
                        {msg.senderName}
                      </span>
                    )}

                    {msg.fileURL ? (
                      msg.fileType?.startsWith("image/") ? (
                        <img
                          src={msg.fileURL}
                          alt="Sent Image"
                          className="h-40 w-40 cursor-pointer rounded-xl object-cover ring-1 ring-[#d6d8ef]"
                          onClick={() => setSelectedImage(msg.fileURL)}
                        />
                      ) : msg.fileType?.startsWith("video/") ? (
                        <video src={msg.fileURL} controls className="w-60 rounded-xl" />
                      ) : (
                        <a
                          href={msg.fileURL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block min-w-[80px] max-w-full break-words rounded-xl border border-[#d6d8ef] bg-[#eef0fb] px-3 py-2 text-[#1a1a2e] transition-colors hover:border-[#3D4DB7]/40"
                        >
                          📄 {msg.fileName}
                        </a>
                      )
                    ) : null}

                    {msg.message && (
                      isSystemMessage ? (
                        <div className="mt-3 rounded-full bg-gray-200 px-4 py-2 text-center text-sm text-gray-600">
                          {msg.message}
                        </div>
                      ) : (
                        <div
                          className={`mt-1 block min-w-[80px] max-w-full whitespace-pre-line break-words px-4 py-2 text-[0.95rem] shadow-sm ${isMine
                            ? "rounded-2xl rounded-tr-sm bg-[#3D4DB7] text-white shadow-[#3D4DB7]/20"
                            : "rounded-2xl rounded-tl-sm border border-[#d6d8ef] bg-white text-[#1a1a2e]"
                            }`}
                          style={{ wordBreak: "break-word", whiteSpace: "pre-line" }}
                        >
                          {msg.message}
                        </div>
                      )
                    )}

                    <div className="mt-0.5 flex items-center gap-1 px-1 text-[10px] text-[#b0b0c8]">
                      {msg.starred && (
                        <FiStar size={10} className="fill-amber-400 text-amber-400" />
                      )}
                      {msg.failed && <span className="text-red-400">Failed to send</span>}
                      {formatTime(msg.createdAt)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ─── Group Settings Menu (three dot) ─── */}
          {groupSettings.show && (
            <div
              ref={settingsRef}
              className="fixed z-50 w-52 rounded-2xl border border-[#d6d8ef] bg-white p-2 shadow-xl"
              style={{ left: groupSettings.x, top: groupSettings.y }}
            >
              {/* Group Info */}
              <div
                onClick={() => {
                  closeGroupSettings();
                  openDetails("overview");
                }}
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#1a1a2e] transition-colors hover:bg-[#eef0fb]"
              >
                <FiInfo size={15} />
                Group info
              </div>

              <input type="file"
                accept="image/*"
                id="groupPhotoChange"
                className="hidden"
                onChange={handleGroupPhotoChange}
              />

              {/* Change Group Photo */}
              <label
                htmlFor="groupPhotoChange"
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#1a1a2e] transition-colors hover:bg-[#eef0fb]"
              >
                <FiImage size={15} />
                Change group photo
              </label>

              {/* Edit Group Details */}
              <div
                onClick={() => {
                  closeGroupSettings();
                  openEditGroup();
                }}
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#1a1a2e] transition-colors hover:bg-[#eef0fb]"
              >
                <FiEdit2 size={15} />
                Edit group details
              </div>

              {/* Add Members */}
              <div
                onClick={(e) => {
                  closeGroupSettings();
                  handleAddMembers(e);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#1a1a2e] transition-colors hover:bg-[#eef0fb]"
              >
                <FaUserPlus size={15} />
                Add members
              </div>

              {/* Media, Links & Files */}
              <div
                onClick={() => {
                  closeGroupSettings();
                  openDetails("media");
                }}
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#1a1a2e] transition-colors hover:bg-[#eef0fb]"
              >
                <FiFolder size={15} />
                Media, links & files
              </div>

              {/* Divider */}
              <div className="my-1 h-px bg-[#d6d8ef]" />

              {/* Exit Group */}
              <div
                onClick={() => {
                  closeGroupSettings();
                  handleExit();
                }}
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-red-400 transition-colors hover:bg-[#eef0fb]"
              >
                <FiLogOut size={15} />
                Exit group
              </div>

              {/* Delete Group - Only Admin */}
              {isAdmin && (
                <div
                  onClick={() => {
                    closeGroupSettings();
                    setConfirmAction("delete");
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-red-400 transition-colors hover:bg-[#eef0fb]"
                >
                  <FiTrash2 size={15} />
                  Delete group
                </div>
              )}
            </div>
          )}

          {addMemberMenu.show && (
            <div
              ref={addMemberRef}
              className="fixed rounded-2xl w-72 p-5 z-50 border transition-all duration-300 ease-out max-lg:!left-3 max-lg:!right-3 max-lg:!w-auto max-lg:!top-16 max-lg:![transform:none]"
              style={{
                top: addMemberMenu.y,
                left: addMemberMenu.x,
                backgroundColor: '#ffffff',
                borderColor: '#d6d8ef',
                boxShadow: '0 20px 40px rgba(61,77,183,0.10)',
                color: '#1a1a2e',
                opacity: menuAnimation ? 1 : 0,
                transform: menuAnimation
                  ? 'translateX(0)'
                  : 'translateX(24px)'
              }}>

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
                        setAddMemberMenu({
                          show: false,
                          x: 0,
                          y: 0,
                        });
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
          )}



          {/* ─── Edit group details ─── */}
          {editGroup.show && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D4DB7]/10 backdrop-blur-sm">
              <div className="w-80 rounded-2xl border border-[#d6d8ef] bg-white p-5 shadow-2xl">
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-semibold text-[#1a1a2e]">Edit group details</p>
                  <button onClick={() => setEditGroup((p) => ({ ...p, show: false }))}>
                    <FiX className="text-[#9090a8] hover:text-[#1a1a2e]" />
                  </button>
                </div>

                {[
                  { key: "name", label: "Group name" },
                  { key: "subject", label: "Subject" },
                ].map(({ key, label }) => (
                  <div key={key} className="mb-3">
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">
                      {label}
                    </p>
                    <input
                      value={editGroup[key]}
                      onChange={(e) => setEditGroup((p) => ({ ...p, [key]: e.target.value }))}
                      className="w-full rounded-xl border border-[#d6d8ef] px-3 py-2 text-sm text-[#1a1a2e] outline-none focus:border-[#3D4DB7] focus:bg-[#eef0fb]"
                    />
                  </div>
                ))}

                <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">
                  About
                </p>
                <textarea
                  rows={3}
                  value={editGroup.bio}
                  onChange={(e) => setEditGroup((p) => ({ ...p, bio: e.target.value }))}
                  className="w-full resize-none rounded-xl border border-[#d6d8ef] px-3 py-2 text-sm text-[#1a1a2e] outline-none focus:border-[#3D4DB7] focus:bg-[#eef0fb]"
                />

                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => setEditGroup((p) => ({ ...p, show: false }))}
                    className="flex-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2 text-sm text-[#9090a8]"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveGroupInfo}
                    className="flex-1 rounded-xl bg-[#3D4DB7] py-2 text-sm font-semibold text-white hover:bg-[#3041a3]"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ─── Exit / Delete group confirm ─── */}
          {confirmAction && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D4DB7]/10 backdrop-blur-sm">
              <div className="w-72 rounded-2xl border border-[#d6d8ef] bg-white p-6 text-center shadow-2xl">
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-red-200 bg-red-50">
                  {confirmAction === "delete" ? (
                    <FiTrash2 size={18} className="text-red-400" />
                  ) : (
                    <FiLogOut size={18} className="text-red-400" />
                  )}
                </div>
                <p className="mb-1 font-medium text-[#1a1a2e]">
                  {confirmAction === "delete" ? "Delete this group?" : "Exit this group?"}
                </p>
                <p className="mb-4 text-xs text-[#9090a8]">
                  {confirmAction === "delete"
                    ? "Shob member r jonno group ar message muche jabe."
                    : "Tumi ar ei group e message pabe na."}
                </p>
                <button
                  onClick={handleConfirmAction}
                  className="mb-2 w-full rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2.5 text-sm text-red-400 transition-colors hover:border-red-400/40"
                >
                  {confirmAction === "delete" ? "Delete group" : "Exit group"}
                </button>
                <button
                  onClick={() => setConfirmAction(null)}
                  className="w-full rounded-xl py-2.5 text-sm text-[#b0b0c8] transition-colors hover:bg-[#eef0fb]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* ─── Message Context Menu ─── */}
          {contextMenu.show && (
            <div
              ref={contextRef}
              className="fixed z-50 min-w-[11rem] rounded-2xl border border-[#d6d8ef] bg-white p-2 shadow-xl"
              style={{ left: contextMenu.x, top: contextMenu.y }}
            >
              <div
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#1a1a2e] transition-colors hover:bg-[#eef0fb]"
                onClick={copyFunction}
              >
                <FiCopy size={15} /> Copy
              </div>
              <div
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#1a1a2e] transition-colors hover:bg-[#eef0fb]"
                onClick={starFunction}
              >
                <FiStar size={15} /> {contextMenu.msg?.starred ? "Unstar" : "Star"}
              </div>
              <div className="my-1 h-px bg-[#d6d8ef]" />
              <div
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-red-400 transition-colors hover:bg-[#eef0fb]"
                onClick={deleteFunction}
              >
                <FiTrash2 size={15} /> Delete
              </div>
            </div>
          )}

          {/* ─── Delete Message Confirmation ─── */}
          {delFunc && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D4DB7]/10 backdrop-blur-sm">
              <div className="w-72 rounded-2xl border border-[#d6d8ef] bg-white p-6 text-center shadow-2xl">
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-red-200 bg-red-50">
                  <FiTrash2 size={18} className="text-red-400" />
                </div>
                <p className="mb-4 font-medium text-[#1a1a2e]">Delete this message?</p>
                {delIsMine ? (
                  <>
                    <button
                      className="mb-2 w-full rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2.5 text-sm text-red-400 transition-colors hover:border-red-400/40"
                      onClick={() => Delete("You")}
                    >
                      Delete for everyone
                    </button>
                    <button
                      className="mb-2 w-full rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2.5 text-sm text-[#9090a8] transition-colors hover:border-[#3D4DB7]/40"
                      onClick={() => Delete("Me")}
                    >
                      Delete for me
                    </button>
                  </>
                ) : (
                  <button
                    className="mb-2 w-full rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2.5 text-sm text-[#9090a8] transition-colors hover:border-[#3D4DB7]/40"
                    onClick={() => Delete("Me1")}
                  >
                    Delete for me
                  </button>
                )}
                <button
                  className="w-full rounded-xl py-2.5 text-sm text-[#b0b0c8] transition-colors hover:bg-[#eef0fb]"
                  onClick={() => {
                    setDelFunc(false);
                    setDelTarget(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* ─── Full Image Preview ─── */}
          {selectedImage && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
              onClick={() => setSelectedImage(null)}
            >
              <TransformWrapper
                initialScale={1}
                wheel={{ step: 0.1 }}
                pinch={{ step: 5 }}
                doubleClick={{ disabled: true }}
              >
                <TransformComponent>
                  <img
                    src={selectedImage}
                    alt="Full Size"
                    className="max-h-full max-w-full rounded-xl"
                  />
                </TransformComponent>
              </TransformWrapper>
            </div>
          )}

          {/* ─── Message Input Bar ─── */}
          <div className="relative flex h-[4rem] items-center gap-2 px-1">
            {file && (
              <div className="absolute bottom-16 left-0 mb-2 flex items-center gap-2 rounded-xl border border-[#d6d8ef] bg-white p-2">
                <img
                  src={filePreview}
                  alt="Preview"
                  className="h-10 w-10 rounded-lg object-cover"
                />
                <span className="max-w-[8rem] truncate text-sm text-[#1a1a2e]">{file.name}</span>
                <button onClick={clearFile}>
                  <FiX
                    size={18}
                    className="text-[#9090a8] transition-colors hover:text-[#1a1a2e]"
                  />
                </button>
              </div>
            )}

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d6d8ef] bg-[#eef0fb] text-[#3D4DB7] transition-colors hover:border-[#3D4DB7] hover:bg-[#3D4DB7] hover:text-white"
            >
              <FiPaperclip size={18} />
            </button>

            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              className="hidden"
              onChange={handleFileChange}
            />

            <textarea
              ref={messageInputRef}
              value={message}
              onChange={handleChange}
              placeholder="Type a message…"
              className="flex-1 resize-none rounded-xl border border-[#d6d8ef] bg-white px-4 py-3 text-[0.95rem] leading-normal text-[#1a1a2e] outline-none transition-all placeholder-[#b0b0c8] focus:border-[#3D4DB7] focus:bg-[#eef0fb]"
              rows={1}
              style={{ minHeight: "42px", maxHeight: "120px" }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
            />

            <button
              onClick={sendMessage}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3D4DB7] text-white shadow-lg shadow-[#3D4DB7]/30 transition-all hover:bg-[#3041a3] active:scale-95"
            >
              <FiSend size={17} />
            </button>
          </div>
        </div>
      </div>
    </div >
  );
};

export default GroupChatPage;

// import { useEffect, useRef, useState } from "react";
// import { useSelector } from "react-redux";
// import { AiOutlineVideoCamera, AiOutlinePhone } from "react-icons/ai";
// import { FiCopy, FiStar, FiTrash2, FiPaperclip, FiSend, FiX } from "react-icons/fi";
// import { IoArrowBack } from "react-icons/io5";
// import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
// import socket from "../../sockets/socket.js";
// import { v4 as uuidv4 } from "uuid";
// import { FaUserPlus } from "react-icons/fa";
// import { userAPI, groupAPI } from "../../api/api.js";
// import { setGroupMessage } from "../../features/groupMessageSlice.js";
// import { useDispatch } from "react-redux";
// import MediaComponent from "./mediaComponent.jsx";
// import LinksComponent from "./linksComponent.jsx";
// import FilesComponent from "./filesComponent.jsx";
// import MembersComponent from "./membersComponent.jsx";
// import { BsThreeDotsVertical } from "react-icons/bs";
// import { BsThreeDotsVertical } from "react-icons/bs";
// import { FaUserPlus } from "react-icons/fa";
// import { FiInfo, FiImage, FiEdit2, FiLogOut, FiFolder } from "react-icons/fi";
// // FiTrash2, FiX, FiCopy, FiStar age theke ache

// const formatTime = (date) => date
//   ? new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
//   : "";

// /* ================= SIDEBAR SECTION COMPONENTS ================= */

// // const MediaComponent = ({ messages, onOpen }) => {
// //   const images = messages.filter((m) => m.fileURL && m.fileType?.startsWith("image/"));
// //   if (!images.length)
// //     return <p className="p-6 text-center text-sm text-[#9090a8]">No media shared yet</p>;
// //   return (
// //     <div className="grid grid-cols-3 gap-2 p-4">
// //       {images.map((m) => (
// //         <img
// //           key={m._id}
// //           src={m.fileURL}
// //           alt="media"
// //           onClick={() => onOpen(m.fileURL)}
// //           className="h-24 w-full cursor-pointer rounded-lg object-cover ring-1 ring-[#d6d8ef] transition hover:opacity-80"
// //         />
// //       ))}
// //     </div>
// //   );
// // };

// // const LinksComponent = ({ messages }) => {
// //   const links = messages.flatMap((m) => (m.message || "").match(urlRegex) || []);
// //   if (!links.length)
// //     return <p className="p-6 text-center text-sm text-[#9090a8]">No links shared yet</p>;
// //   return (
// //     <div className="space-y-2 p-4">
// //       {links.map((l, i) => (
// //         <a
// //           key={i}
// //           href={l}
// //           target="_blank"
// //           rel="noreferrer"
// //           className="block truncate rounded-xl border border-[#d6d8ef] bg-[#eef0fb] px-3 py-2 text-sm text-[#3D4DB7] transition-colors hover:bg-[#d6d8ef]"
// //         >
// //           {l}
// //         </a>
// //       ))}
// //     </div>
// //   );
// // };

// // const FilesComponent = ({ messages }) => {
// //   const files = messages.filter((m) => m.fileURL && !m.fileType?.startsWith("image/"));
// //   if (!files.length)
// //     return <p className="p-6 text-center text-sm text-[#9090a8]">No files shared yet</p>;
// //   return (
// //     <div className="space-y-2 p-4">
// //       {files.map((m) => (
// //         <a
// //           key={m._id}
// //           href={m.fileURL}
// //           target="_blank"
// //           rel="noreferrer"
// //           className="block truncate rounded-xl border border-[#d6d8ef] bg-[#eef0fb] px-3 py-2 text-sm text-[#1a1a2e] transition-colors hover:border-[#3D4DB7]/40"
// //         >
// //           📄 {m.fileName}
// //         </a>
// //       ))}
// //     </div>
// //   );
// // };

// // const MembersComponent = ({
// //   groupId,
// //   members = [],
// //   createdBy,
// //   myId
// // }) => {

// //   const dispatch = useDispatch();
// //   const [friends, setFriends] = useState([]);
// //   const [chooseMember, setChooseMember] = useState(false);
// //   const [selectedMembers, setSelectedMembers] = useState([]);
// //   const [loading, setLoading] = useState(false);
// //   const [fetching, setFetching] = useState(false);

// //   // Convert member object or ID into string ID
// //   const getMemberId = (member) => {
// //     if (!member) return "";

// //     return String(
// //       typeof member === "string"
// //         ? member
// //         : member._id || member.id || ""
// //     );
// //   };

// //   // Fetch users
// //   const handleAddMembers = async () => {
// //     try {
// //       setFetching(true);

// //       const response = await userAPI.searchGroupUser(myId);

// //       console.log("GData:", response?.data);

// //       // Make sure response is an array
// //       const users = Array.isArray(response?.data)
// //         ? response.data
// //         : [];

// //       setFriends(users);
// //       setSelectedMembers([]);
// //       setChooseMember(true);

// //     } catch (error) {
// //       console.error(
// //         "Fetch users error:",
// //         error.response?.data || error.message
// //       );
// //     } finally {
// //       setFetching(false);
// //     }
// //   };

// //   // Select / Unselect member
// //   const handleMemberSelect = (userId) => {
// //     const id = String(userId);

// //     setSelectedMembers((prev) =>
// //       prev.includes(id)
// //         ? prev.filter((item) => item !== id)
// //         : [...prev, id]
// //     );
// //   };

// //   // Update group members
// //   const handleUpdateGroup = async () => {
// //     if (selectedMembers.length === 0 || loading) return;

// //     try {
// //       setLoading(true);

// //       // Existing group member IDs
// //       const existingMemberIds = members.map(getMemberId);

// //       // Remove existing members and current user
// //       const newMembers = selectedMembers.filter(
// //         (id) =>
// //           !existingMemberIds.includes(String(id)) &&
// //           String(id) !== String(myId)
// //       );

// //       if (newMembers.length === 0) {
// //         console.log("No new members to add.");
// //         return;
// //       }

// //       // Send members to backend
// //       const response = await groupAPI.updateGroup({
// //         groupId,
// //         members: newMembers
// //       });

// //       if (response?.data?.success) {
// //         console.log(
// //           "Members added successfully:",
// //           response.data
// //         );

// //         dispatch(setGroupMessage(response?.group));
// //         setSelectedMembers([]);
// //         setChooseMember(false);

// //         // Optional: refresh group data here
// //       } else {
// //         console.error(
// //           "Failed to update group:",
// //           response?.data
// //         );
// //       }

// //     } catch (error) {
// //       console.error(
// //         "Update group error:",
// //         error.response?.data || error.message
// //       );
// //     } finally {
// //       setLoading(false);
// //     }
// //   };

// //   // Filter users who are not already group members
// //   const availableFriends = friends.filter((friend) => {
// //     const friendId = getMemberId(friend);

// //     if (!friendId) return false;

// //     const alreadyMember = members.some(
// //       (member) => getMemberId(member) === friendId
// //     );

// //     const isCurrentUser = friendId === String(myId);

// //     return !alreadyMember && !isCurrentUser;
// //   });

// //   return (
// //     <div className="p-4">
// //       {/* Header: count + Add Members button */}
// //       <div className="mb-3 flex items-center justify-between">
// //         <p className="text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">
// //           {members.length} {members.length === 1 ? "Member" : "Members"}
// //         </p>

// //         <button
// //           type="button"
// //           onClick={handleAddMembers}
// //           disabled={fetching || chooseMember}
// //           title="Add Members"
// //           className="flex items-center gap-1.5 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] px-3 py-1.5 text-xs font-medium text-[#3D4DB7] transition-colors hover:border-[#3D4DB7] hover:bg-[#3D4DB7] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
// //         >
// //           <FaUserPlus size={13} />
// //           Add
// //         </button>
// //       </div>

// //       {/* Existing Members */}
// //       <div className="space-y-2">
// //         {members.map((member) => {
// //           const id = getMemberId(member);

// //           const name =
// //             typeof member === "string"
// //               ? `User ${id.slice(-4)}`
// //               : member?.fullName || member?.name || `User ${id.slice(-4)}`;

// //           const avatar = typeof member === "string" ? null : member?.avatar;
// //           const isAdmin = id === getMemberId(createdBy);
// //           const isMe = id === String(myId);

// //           return (
// //             <div
// //               key={id}
// //               className="flex items-center gap-3 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] px-3 py-2"
// //             >
// //               {avatar ? (
// //                 <img src={avatar} alt={name} className="h-9 w-9 shrink-0 rounded-full object-cover" />
// //               ) : (
// //                 <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3D4DB7] text-sm font-semibold text-white">
// //                   {name[0]?.toUpperCase()}
// //                 </div>
// //               )}

// //               <span className="min-w-0 flex-1 truncate text-sm text-[#1a1a2e]">
// //                 {name}
// //                 {isMe && <span className="ml-1 text-[#9090a8]">(You)</span>}
// //               </span>

// //               {isAdmin && (
// //                 <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
// //                   Admin
// //                 </span>
// //               )}
// //             </div>
// //           );
// //         })}
// //       </div>

// //       {/* Select New Members */}
// //       {chooseMember && (
// //         <div className="mt-4 rounded-2xl border border-[#d6d8ef] bg-white p-3">
// //           <div className="mb-2 flex items-center justify-between">
// //             <p className="text-sm font-semibold text-[#1a1a2e]">Add members</p>
// //             {selectedMembers.length > 0 && (
// //               <span className="rounded-full bg-[#eef0fb] px-2 py-0.5 text-[10px] font-medium text-[#3D4DB7]">
// //                 {selectedMembers.length} selected
// //               </span>
// //             )}
// //           </div>

// //           {fetching ? (
// //             <p className="py-4 text-center text-sm text-[#9090a8]">Loading users...</p>
// //           ) : availableFriends.length === 0 ? (
// //             <p className="py-4 text-center text-sm text-[#9090a8]">
// //               No new users available to add.
// //             </p>
// //           ) : (
// //             <ul className="custom-scrollbar flex max-h-52 flex-col gap-1 overflow-y-auto">
// //               {availableFriends.map((friend) => {
// //                 const friendId = getMemberId(friend);
// //                 const isSelected = selectedMembers.includes(friendId);

// //                 return (
// //                   <li
// //                     key={friendId}
// //                     onClick={() => handleMemberSelect(friendId)}
// //                     className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors ${isSelected
// //                       ? "border-[#3D4DB7]/40 bg-[#eef0fb]"
// //                       : "border-transparent hover:bg-[#f4f6fb]"
// //                       }`}
// //                   >
// //                     {friend.avatar ? (
// //                       <img
// //                         src={friend.avatar}
// //                         alt={friend.fullName || "User"}
// //                         className="h-10 w-10 shrink-0 rounded-full object-cover"
// //                       />
// //                     ) : (
// //                       <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3D4DB7] font-semibold text-white">
// //                         {friend.fullName?.[0]?.toUpperCase() || "U"}
// //                       </div>
// //                     )}

// //                     <div className="min-w-0 flex-1">
// //                       <p className="truncate text-sm font-semibold text-[#1a1a2e]">
// //                         {friend.fullName || "Unknown User"}
// //                       </p>
// //                       <p className="truncate text-xs text-[#9090a8]">
// //                         @{friend.userName || "unknown"}
// //                       </p>
// //                     </div>

// //                     <input
// //                       type="checkbox"
// //                       checked={isSelected}
// //                       onChange={() => handleMemberSelect(friendId)}
// //                       onClick={(e) => e.stopPropagation()}
// //                       className="h-4 w-4 accent-[#3D4DB7]"
// //                     />
// //                   </li>
// //                 );
// //               })}
// //             </ul>
// //           )}

// //           {/* Buttons */}
// //           <div className="mt-3 flex gap-2">
// //             <button
// //               type="button"
// //               onClick={() => {
// //                 setChooseMember(false);
// //                 setSelectedMembers([]);
// //               }}
// //               className="flex-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2 text-sm text-[#9090a8] transition-colors hover:border-red-400/60 hover:text-red-400"
// //             >
// //               Cancel
// //             </button>

// //             <button
// //               type="button"
// //               disabled={selectedMembers.length === 0 || loading}
// //               onClick={handleUpdateGroup}
// //               className="flex-1 rounded-xl bg-[#3D4DB7] py-2 text-sm font-semibold text-white shadow-lg shadow-[#3D4DB7]/30 transition-all hover:bg-[#3041a3] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
// //             >
// //               {loading
// //                 ? "Updating..."
// //                 : selectedMembers.length > 0
// //                   ? `Add ${selectedMembers.length}`
// //                   : "Add"}
// //             </button>
// //           </div>
// //         </div>
// //       )}
// //     </div>
// //   );
// // };

// /* ================= MAIN PAGE ================= */
// const GroupChatPage = () => {

//   const { groupMessage } = useSelector((state) => state.groupMessage);
//   const { user } = useSelector((state) => state.user);

//   const group = groupMessage || {};

//   const myId = user?._id || user?.user?._id;
//   const myName = user?.fullName || user?.user?.fullName || "You";
//   const memberCount = group.members?.length || 0;

//   /*
//     message shape:
//     { _id, senderId, senderName, senderAvatar, message, fileURL, fileType, fileName, createdAt, starred, failed }
//   */
//   const [messages, setMessages] = useState([]);
//   const [message, setMessage] = useState("");
//   const [file, setFile] = useState(null);
//   const [filePreview, setFilePreview] = useState(null);
//   const [selectedImage, setSelectedImage] = useState(null);

//   // group details panel
//   const [groupDetails, setGroupDetails] = useState(false);
//   const [activeSection, setActiveSection] = useState("overview");
//   const [isZoomed, setIsZoomed] = useState(false);
//   const [menuAnimation, setMenuAnimation] = useState(true);

//   // context menu + delete
//   const [contextMenu, setContextMenu] = useState({ show: false, x: 0, y: 0, msg: null });
//   const [delFunc, setDelFunc] = useState(false);
//   const [delIsMine, setDelIsMine] = useState(false);
//   const [delTarget, setDelTarget] = useState(null);

//   const animTimer = useRef(null);
//   const chatContainerRef = useRef(null);
//   const messageInputRef = useRef(null);
//   const fileInputRef = useRef(null);
//   const detailsRef = useRef(null);
//   const contextRef = useRef(null);

//   const [groupSettings, setGroupSettings] = useState({ show: false, x: 0, y: 0 });
//   const [confirmAction, setConfirmAction] = useState(null); // "delete" | "exit" | null
//   const [editGroup, setEditGroup] = useState({ show: false, name: "", subject: "", bio: "" });
//   const [avatarOverride, setAvatarOverride] = useState(null);

//   const settingsRef = useRef(null);
//   const settingsBtnRef = useRef(null);
//   const photoInputRef = useRef(null);

//   const groupAvatar = avatarOverride || group.avatar; // JSX e group.avatar er jaygay eta use koro
//   const isAdmin = String(group.createdBy?._id || group.createdBy) === String(myId);

//   /* ---------- auto scroll ---------- */
//   useEffect(() => {
//     const el = chatContainerRef.current;
//     if (el) el.scrollTop = el.scrollHeight;
//   }, [messages]);

//   /* ---------- details panel: bairey click korle bondho ---------- */
//   useEffect(() => {

//     const handler = (e) => {
//       if (isZoomed) return;
//       if (detailsRef.current && !detailsRef.current.contains(e.target)) {
//         setGroupDetails(false);
//       }
//     };

//     if (groupDetails) document.addEventListener("mousedown", handler);

//     return () => document.removeEventListener("mousedown", handler);
//   }, [groupDetails, isZoomed]);

//   /* ---------- context menu: bairey click korle bondho ---------- */
//   useEffect(() => {
//     if (!contextMenu.show) return;
//     const handler = (e) => {
//       if (contextRef.current && !contextRef.current.contains(e.target)) {
//         setContextMenu((p) => ({ ...p, show: false }));
//       }
//     };
//     document.addEventListener("mousedown", handler);
//     return () => document.removeEventListener("mousedown", handler);
//   }, [contextMenu.show]);

//   useEffect(() => () => clearTimeout(animTimer.current), []);

//   /* ---------- profile panel ---------- */
//   const openProfileContext = (e) => {
//     e.preventDefault();

//     setActiveSection("overview");
//     setGroupDetails(true);
//     setMenuAnimation(false);

//     clearTimeout(animTimer.current);
//     animTimer.current = setTimeout(() => setMenuAnimation(true), 300);
//   };

//   const openContextMenu = (msg, e) => {
//     e.preventDefault();

//     const menuW = 190;
//     const menuH = 150;
//     const x = Math.min(e.clientX, window.innerWidth - menuW - 8);
//     const y = Math.min(e.clientY, window.innerHeight - menuH - 8);

//     setContextMenu({ show: true, x, y, msg });
//   };

//   /* ---------- context menu / star / copy / delete ---------- */
//   const closeContextMenu = () => setContextMenu((p) => ({ ...p, show: false }));

//   const openGroupSettings = () => {
//     e.preventDefault();

//     const menuW = 190;
//     const menuH = 150;
//     const x = Math.min(e.clientX, window.innerWidth - menuW - 8);
//     const y = Math.min(e.clientY, window.innerHeight - menuH - 8);

//     setGroupSettings({ show: true, x, y, msg });
//   }

//   const closeGroupSettings = () => setGroupSettings((p) => ({ ...p, show: false }));

//   const handleStar = (id) => setMessages((prev) => prev.map((m) => (m._id === id ? { ...m, starred: !m.starred } : m)));

//   const copyFunction = () => {
//     if (!contextMenu.msg) return;
//     navigator.clipboard.writeText(contextMenu.msg.message || "");
//     closeContextMenu();
//   };

//   const starFunction = () => {
//     if (!contextMenu.msg) return;
//     handleStar(contextMenu.msg._id);
//     closeContextMenu();
//   };

//   const deleteFunction = () => {
//     if (!contextMenu.msg) return;
//     setDelTarget(contextMenu.msg);
//     setDelIsMine(String(contextMenu.msg.senderId) === String(myId));
//     setDelFunc(true);
//     closeContextMenu();
//   };

//   const Delete = (type) => {
//     if (!delTarget) return;
//     // type: "You" (everyone) | "Me" | "Me1"
//     socket.emit("delete groupMessage", {
//       groupId: group._id,
//       identifier: delTarget._id,
//       type,
//     });
//     setMessages((prev) => prev.filter((m) => m._id !== delTarget._id));
//     setDelFunc(false);
//     setDelTarget(null);
//   };

//   /* ---------- input handlers ---------- */
//   const handleFileChange = (e) => {
//     const selectedFile = e.target.files?.[0];
//     if (!selectedFile) return;
//     setFile(selectedFile);
//     setFilePreview(URL.createObjectURL(selectedFile));
//   };

//   const clearFile = () => {
//     if (filePreview) URL.revokeObjectURL(filePreview);
//     setFile(null);
//     setFilePreview(null);
//     if (fileInputRef.current) fileInputRef.current.value = "";
//   };

//   const handleChange = (e) => {
//     setMessage(e.target.value);
//     e.target.style.height = "42px";
//     e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
//   };

//   /* ================= HELPERS ================= */

//   // id diye member r name/avatar ber kore
//   const getMember = (id) => {
//     const m = (group.members || []).find(
//       (x) => String(typeof x === "string" ? x : x._id || x.id) === String(id),
//     );
//     return m && typeof m === "object" ? m : null;
//   };

//   // file ke UI r fileURL e convert kore (live buffer ba stored base64, duto-i)
//   const buildFile = (data) => {
//     const { file: f, buf, fileType, fileName } = data;

//     if (f?.fileData && f?.fileType) {
//       return {
//         fileURL: `data:${f.fileType};base64,${f.fileData}`,
//         fileType: f.fileType,
//         fileName: f.fileName || null,
//       };
//     }

//     if (buf) {
//       const blob = new Blob([new Uint8Array(buf)], { type: fileType });
//       return { fileURL: URL.createObjectURL(blob), fileType, fileName: fileName || null };
//     }

//     return { fileURL: null, fileType: null, fileName: null };
//   };

//   // server theke asha data ke UI message e convert kore
//   const toUiMessage = (data) => {
//     const sender = getMember(data.senderId);
//     const mine = String(data.senderId) === String(myId);

//     return {
//       _id: data.identifier,
//       senderId: data.senderId,
//       senderName: mine
//         ? myName
//         : sender?.name || data.fullName || `User ${String(data.senderId).slice(-4)}`,
//       senderAvatar: sender?.avatar || data.senderAvatar || null,
//       message: data.sms,
//       ...buildFile(data),
//       createdAt: data.createdAt || new Date().toISOString(),
//       starred: false,
//     };
//   };

//   /* ================= SOCKET LISTENERS ================= */

//   // 1. Group change hole shudhu tokhon-i purono message muche dao
//   useEffect(() => {
//     setMessages([]);
//   }, [group._id]);

//   // 2. Purono (stored) message listener
//   useEffect(() => {

//     if (!group._id) return;

//     const handleStoredGroupMessages = (list) => {
//       const loaded = (list || []).map(toUiMessage);

//       // live message age ese thakle merge koro, duplicate bad dao
//       setMessages((prev) => {
//         const ids = new Set(loaded.map((m) => m._id));
//         const live = prev.filter((m) => !ids.has(m._id));
//         return [...loaded, ...live];
//       });
//     };

//     socket.on("stored groupMessages", handleStoredGroupMessages);

//     return () => {
//       socket.off("stored groupMessages", handleStoredGroupMessages);
//     };
//   }, [group._id, group.members, myId, myName]);

//   // 3. Notun (live) message listener
//   useEffect(() => {
//     if (!group._id) return;

//     const handleReceiveGroupMessage = (data) => {
//       // onno group er message ashle ignore
//       if (data.groupId && String(data.groupId) !== String(group._id)) return;

//       setMessages((prev) => {
//         // duplicate thakle skip
//         if (prev.some((m) => m._id === data.identifier)) return prev;
//         return [...prev, toUiMessage(data)];
//       });
//     };

//     socket.on("receive groupMessage", handleReceiveGroupMessage);

//     return () => {
//       socket.off("receive groupMessage", handleReceiveGroupMessage);
//     };
//   }, [group._id, group.members, myId, myName]);

//   // 4. Onno member "delete for everyone" korle
//   useEffect(() => {
//     if (!group._id) return;

//     const handleDeleted = (identifier) =>
//       setMessages((prev) => prev.filter((m) => m._id !== identifier));

//     socket.on("delete groupMessage", handleDeleted);
//     return () => {
//       socket.off("delete groupMessage", handleDeleted);
//     };
//   }, [group._id]);

//   // 5. Server theke error (jemon: member na hole)
//   useEffect(() => {
//     const handleGroupError = (err) => console.error("Group error:", err?.message);

//     socket.on("group error", handleGroupError);

//     return () => {
//       socket.off("group error", handleGroupError);
//     };
//   }, []);

//   // 6. Join: shob listener-er PORE. Reconnect hole abar join
//   useEffect(() => {
//     if (!group._id || !myId) return;

//     const join = () => socket.emit("join group", { groupId: group._id, userId: myId });

//     join();
//     socket.io.on("reconnect", join);

//     return () => {
//       socket.io.off("reconnect", join);
//       socket.emit("leave group", { groupId: group._id });
//     };
//   }, [group._id, myId]);

//   /* ================= SEND MESSAGE ================= */
//   const sendMessage = async () => {
//     if (!message.trim() && !file) return;
//     if (!group._id) return;

//     let fileBuffer, fileType, fileName, fileURL;

//     if (file) {
//       fileBuffer = await file.arrayBuffer();
//       fileName = file.name;
//       fileType = file.type;
//       fileURL = URL.createObjectURL(
//         new Blob([new Uint8Array(fileBuffer)], { type: fileType }),
//       );
//     }

//     const identifier = uuidv4();

//     const sendItem = {
//       groupId: group._id,
//       senderId: myId,
//       fullName: myName,
//       senderAvatar: user?.avatar,
//       identifier,
//       sms: message,
//       fileName,
//       fileType,
//       fileBuffer,
//     };

//     // nijer screen e sathe sathe dekhao
//     setMessages((prev) => [
//       ...prev,
//       {
//         _id: identifier,
//         senderId: myId,
//         senderName: myName,
//         message,
//         fileName,
//         fileType,
//         fileURL,
//         createdAt: new Date().toISOString(),
//         starred: false,
//         failed: false,
//       },
//     ]);

//     // ack diye jani server e save hoyeche kina
//     socket.emit("send groupMessage", sendItem, (res) => {
//       if (!res?.ok) {
//         setMessages((prev) =>
//           prev.map((m) => (m._id === identifier ? { ...m, failed: true } : m)),
//         );
//       }
//     });

//     setMessage("");
//     setFile(null);
//     setFilePreview(null);
//     if (fileInputRef.current) fileInputRef.current.value = "";
//     if (messageInputRef.current) messageInputRef.current.style.height = "42px";
//   };

//   const sidebarItems = [
//     { key: "overview", label: "Overview" },
//     { key: "media", label: "Media" },
//     { key: "links", label: "Links" },
//     { key: "files", label: "Files" },
//     { key: "members", label: "Members" },
//   ];

//   // details panel kholar common function (event charao)
//   const openDetails = (section = "overview") => {
//     setActiveSection(section);
//     setGroupDetails(true);
//     setMenuAnimation(false);
//     clearTimeout(animTimer.current);
//     animTimer.current = setTimeout(() => setMenuAnimation(true), 300);
//   };

//   // bairey click korle bondho (button nijeke bad)
//   useEffect(() => {
//     if (!groupSettings.show) return;
//     const handler = (e) => {
//       if (settingsRef.current?.contains(e.target)) return;
//       if (settingsBtnRef.current?.contains(e.target)) return;
//       closeGroupSettings();
//     };
//     document.addEventListener("mousedown", handler);
//     return () => document.removeEventListener("mousedown", handler);
//   }, [groupSettings.show]);

//   const handleGroupPhotoChange = (e) => {
//     const f = e.target.files?.[0];
//     if (!f) return;
//     setAvatarOverride(URL.createObjectURL(f)); // sathe sathe dekhao
//     // TODO: backend e upload koro (API / dispatch), jemon FormData e f append kore
//     e.target.value = "";
//   };

//   const openEditGroup = () =>
//     setEditGroup({
//       show: true,
//       name: group.name || "",
//       subject: group.subject || "",
//       bio: group.bio || "",
//     });

//   const handleSaveGroupInfo = () => {
//     // TODO: backend e update koro (name, subject, bio = editGroup.*)
//     setEditGroup((p) => ({ ...p, show: false }));
//   };

//   const handleConfirmAction = () => {
//     if (confirmAction === "delete") {
//       // TODO: delete group API, tarpor chat list e navigate koro
//     } else if (confirmAction === "exit") {
//       // TODO: exit group API, tarpor chat list e navigate koro
//     }
//     setConfirmAction(null);
//   };

//   const settingsItems = [
//     { icon: FiInfo, label: "Group info", fn: () => openDetails("overview") },
//     { icon: FiImage, label: "Change group photo", fn: () => photoInputRef.current?.click() },
//     { icon: FiEdit2, label: "Edit group details", fn: openEditGroup },
//     { icon: FaUserPlus, label: "Add members", fn: () => openDetails("members") },
//     { icon: FiFolder, label: "Media, links & files", fn: () => openDetails("media") },
//     { divider: true },
//     { icon: FiLogOut, label: "Exit group", danger: true, fn: () => setConfirmAction("exit") },
//     ...(isAdmin
//       ? [{ icon: FiTrash2, label: "Delete group", danger: true, fn: () => setConfirmAction("delete") }]
//       : []),
//   ];

//   return (
//     <div className="relative z-10 mt-[0.7rem] flex min-h-screen w-full flex-col items-center justify-between bg-[#f0f1f8] pl-[0.9rem] pr-[0.9rem]">

//       {/* ─── Header / Group bar ─── */}
//       <div className="sticky top-0 z-30 flex h-[4.5rem] w-full cursor-pointer items-center justify-between rounded-xl border border-[#d6d8ef] bg-white px-3"
//         onClick={openProfileContext}
//         onContextMenu={openProfileContext}>
//         <div className="flex items-center gap-3">
//           <button className="rounded-full p-2 text-[#9090a8] hover:bg-[#eef0fb] md:hidden"
//             onClick={(e) => {
//               e.stopPropagation();
//               window.history.back();
//             }}>
//             <IoArrowBack size={20} />
//           </button>

//           <img src={group.avatar}
//             alt=""
//             className="h-11 w-11 rounded-full border border-[#d6d8ef] object-cover" />
//           <div className="flex flex-col justify-center">
//             <h2 className="text-[0.95rem] font-semibold leading-tight text-[#1a1a2e]">
//               {group.name || "Group"}
//             </h2>
//             <p className="flex items-center gap-1 text-xs font-medium text-[#9090a8]">
//               <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#9090a8]" />
//               {memberCount} {memberCount === 1 ? "member" : "members"}
//               {group.subject ? ` • ${group.subject}` : ""}
//             </p>
//           </div>
//         </div>

//         <div className="flex gap-[1rem]">
//           <div
//             className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#d6d8ef] bg-[#eef0fb] text-[#3D4DB7] transition-colors hover:border-[#3D4DB7] hover:bg-[#3D4DB7] hover:text-white"
//             onClick={(e) => {
//               e.stopPropagation();
//               alert("Video call feature will be available within one week");
//             }}
//           >
//             <AiOutlineVideoCamera size={20} />
//           </div>
//           <div
//             ref={settingsBtnRef}
//             className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#d6d8ef] bg-[#eef0fb] text-[#3D4DB7] transition-colors hover:border-[#3D4DB7] hover:bg-[#3D4DB7] hover:text-white"
//             onClick={openGroupSettings}
//             onContextMenu={openGroupSettings}
//           >
//             <BsThreeDotsVertical size={20} />
//           </div>
//         </div>
//       </div>

//       {/* ─── Group Details Panel ─── */}
//       {groupDetails && (
//         <div
//           ref={detailsRef}
//           className={`absolute z-40 mt-[4rem] h-[29rem] w-[30rem] max-w-[95vw] overflow-hidden rounded-2xl border border-[#d6d8ef] shadow-2xl transition-all duration-300 ${menuAnimation ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"
//             }`}
//         >
//           <div className="flex h-full">
//             {/* Left sidebar */}
//             <div className="flex w-[8rem] flex-col gap-3 border-r border-[#d6d8ef] bg-[#eef0fb] pl-4 pt-4">
//               {sidebarItems.map(({ key, label }) => (
//                 <div
//                   key={key}
//                   onClick={() => setActiveSection(key)}
//                   className={`mr-2 cursor-pointer rounded-lg px-2 py-1 text-sm transition-colors hover:bg-[#d6d8ef] hover:text-[#3D4DB7] ${activeSection === key
//                     ? "bg-[#d6d8ef] font-medium text-[#3D4DB7]"
//                     : "text-[#9090a8]"
//                     }`}
//                 >
//                   {label}
//                 </div>
//               ))}
//             </div>

//             {/* Right content */}
//             <div className="flex-1 overflow-y-auto bg-white">
//               {activeSection === "overview" && (
//                 <div>
//                   <div className="flex flex-col items-center overflow-hidden rounded-lg p-4">
//                     {/* Group Picture */}
//                     <div
//                       className={
//                         isZoomed
//                           ? "fixed inset-0 z-50 flex items-center justify-center bg-black"
//                           : "relative h-28 w-28"
//                       }
//                     >
//                       {isZoomed && (
//                         <div
//                           className="absolute left-7 top-7 z-50 cursor-pointer text-white"
//                           onClick={() => setIsZoomed(false)}
//                         >
//                           <IoArrowBack size={24} />
//                         </div>
//                       )}

//                       {isZoomed ? (
//                         <TransformWrapper
//                           initialScale={1}
//                           wheel={{ step: 0.1 }}
//                           pinch={{ step: 5 }}
//                           doubleClick={{ disabled: true }}
//                         >
//                           <TransformComponent>
//                             <img
//                               src={group.avatar}
//                               alt="group"
//                               className="h-[95vh] w-[48vw] object-contain"
//                             />
//                           </TransformComponent>
//                         </TransformWrapper>
//                       ) : (
//                         <img
//                           src={group.avatar}
//                           alt=""
//                           onClick={() => setIsZoomed(true)}
//                           className="absolute h-28 w-28 cursor-pointer rounded-full object-cover ring-2 ring-[#3D4DB7]/30"
//                         />
//                       )}
//                     </div>

//                     {/* Name + members badge */}
//                     <div className="mt-4 flex items-center gap-2">
//                       <h2 className="text-xl font-bold text-[#1a1a2e]">{group.name}</h2>
//                       <span className="rounded-full bg-[#eef0fb] px-2 py-0.5 text-xs font-medium text-[#9090a8]">
//                         👥 {memberCount}
//                       </span>
//                     </div>

//                     {/* Action buttons */}
//                     <div className="flex w-full justify-center gap-4 py-5">
//                       <div className="flex h-[4.5rem] w-[7rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] text-[#9090a8] transition-colors hover:border-[#3D4DB7] hover:text-[#3D4DB7]">
//                         <AiOutlineVideoCamera size={22} />
//                         <p className="text-xs">Video</p>
//                       </div>
//                       <div className="flex h-[4.5rem] w-[7rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] text-[#9090a8] transition-colors hover:border-[#3D4DB7] hover:text-[#3D4DB7]">
//                         <AiOutlinePhone size={22} className="rotate-90" />
//                         <p className="text-xs">Audio</p>
//                       </div>
//                     </div>
//                   </div>

//                   {group.subject && (
//                     <div className="mb-4 px-4">
//                       <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">
//                         Subject
//                       </p>
//                       <p className="text-sm text-[#1a1a2e]">{group.subject}</p>
//                     </div>
//                   )}

//                   <div className="mb-4 px-4">
//                     <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">
//                       About
//                     </p>
//                     <p className="text-sm text-[#1a1a2e]">{group.bio || "No description"}</p>
//                   </div>

//                   <div className="mb-4 px-4">
//                     <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">
//                       Created
//                     </p>
//                     <p className="text-sm text-[#1a1a2e]">
//                       {group.createdAt ? new Date(group.createdAt).toLocaleDateString() : "-"}
//                     </p>
//                   </div>

//                   <div className="mb-4 flex justify-between gap-3 px-4">
//                     <button className="flex-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2 text-sm text-[#9090a8] transition-colors hover:border-red-400/60 hover:text-red-400">
//                       Exit group
//                     </button>
//                     <button className="flex-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2 text-sm text-[#9090a8] transition-colors hover:border-[#3D4DB7]/60 hover:text-[#3D4DB7]">
//                       Report group
//                     </button>
//                   </div>
//                 </div>
//               )}
//               {activeSection === "media" && (
//                 <MediaComponent messages={messages} onOpen={setSelectedImage} />
//               )}
//               {activeSection === "links" && <LinksComponent messages={messages} />}
//               {activeSection === "files" && <FilesComponent messages={messages} />}
//               {activeSection === "members" && (
//                 <MembersComponent
//                   groupId={group._id}
//                   members={group.members}
//                   createdBy={group.createdBy}
//                   myId={myId}
//                 />
//               )}
//             </div>
//           </div>
//         </div>
//       )}

//       {/* ─── Message Section ─── */}
//       <div className="w-full flex-1 bg-cover bg-center">
//         <div className="flex w-full flex-col">
//           {/* Chat messages */}
//           <div
//             ref={chatContainerRef}
//             className="custom-scrollbar max-h-[82.5vh] min-h-[72vh] overflow-y-auto bg-transparent p-4 lg:max-h-[77vh]"
//           >
//             {messages?.length === 0 && (
//               <div className="flex h-[60vh] flex-col items-center justify-center text-center text-[#9090a8]">
//                 <p className="text-sm">No messages yet</p>
//                 <p className="text-xs">Say hi to {group.name || "the group"} 👋</p>
//               </div>
//             )}

//             {messages?.map((msg) => {
//               const isMine = String(msg.senderId) === String(myId);
//               return (
//                 <div
//                   key={msg._id}
//                   className={`mb-[0.5rem] flex w-full ${isMine ? "justify-end" : "justify-start"}`}
//                 >
//                   <div
//                     className={`relative flex flex-col ${isMine ? "items-end" : "items-start"}`}
//                     onContextMenu={(e) => openContextMenu(msg, e)}
//                     style={{ width: "fit-content", maxWidth: "60%" }}
//                   >
//                     {/* sender name (onno member der jonno) */}
//                     {!isMine && (
//                       <span className="mb-0.5 ml-1 text-xs font-medium text-[#3D4DB7]">
//                         {msg.senderName}
//                       </span>
//                     )}

//                     {msg.fileURL ? (
//                       msg.fileType?.startsWith("image/") ? (
//                         <img
//                           src={msg.fileURL}
//                           alt="Sent Image"
//                           className="h-40 w-40 cursor-pointer rounded-xl object-cover ring-1 ring-[#d6d8ef]"
//                           onClick={() => setSelectedImage(msg.fileURL)}
//                         />
//                       ) : msg.fileType?.startsWith("video/") ? (
//                         <video src={msg.fileURL} controls className="w-60 rounded-xl" />
//                       ) : (
//                         <a
//                           href={msg.fileURL}
//                           target="_blank"
//                           rel="noopener noreferrer"
//                           className="block min-w-[80px] max-w-full break-words rounded-xl border border-[#d6d8ef] bg-[#eef0fb] px-3 py-2 text-[#1a1a2e] transition-colors hover:border-[#3D4DB7]/40"
//                         >
//                           📄 {msg.fileName}
//                         </a>
//                       )
//                     ) : null}

//                     {msg.message && (
//                       <div
//                         className={`mt-1 block min-w-[80px] max-w-full whitespace-pre-line break-words px-4 py-2 text-[0.95rem] shadow-sm ${isMine
//                           ? "rounded-2xl rounded-tr-sm bg-[#3D4DB7] text-white shadow-[#3D4DB7]/20"
//                           : "rounded-2xl rounded-tl-sm border border-[#d6d8ef] bg-white text-[#1a1a2e]"
//                           }`}
//                         style={{ wordBreak: "break-word", whiteSpace: "pre-line" }}
//                       >
//                         {msg.message}
//                       </div>
//                     )}

//                     <div className="mt-0.5 flex items-center gap-1 px-1 text-[10px] text-[#b0b0c8]">
//                       {msg.starred && <FiStar size={10} className="fill-amber-400 text-amber-400" />}
//                       {msg.failed && <span className="text-red-400">Failed to send</span>}
//                       {formatTime(msg.createdAt)}
//                     </div>
//                   </div>
//                 </div>
//               );
//             })}
//           </div>

//           {groupSettings.show && (
//             <div
//               ref={settingsRef}
//               className="fixed z-50 w-52 rounded-2xl border border-[#d6d8ef] bg-white p-2 shadow-xl"
//               style={{ left: groupSettings.x, top: groupSettings.y }}
//             >
//               {settingsItems.map((item, i) =>
//                 item.divider ? (
//                   <div key={i} className="my-1 h-px bg-[#d6d8ef]" />
//                 ) : (
//                   <div
//                     key={item.label}
//                     onClick={() => {
//                       closeGroupSettings();
//                       item.fn();
//                     }}
//                     className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors hover:bg-[#eef0fb] ${item.danger ? "text-red-400" : "text-[#1a1a2e]"
//                       }`}
//                   >
//                     <item.icon size={15} /> {item.label}
//                   </div>
//                 ),
//               )}
//             </div>
//           )}

//           <input
//             type="file"
//             accept="image/*"
//             ref={photoInputRef}
//             className="hidden"
//             onChange={handleGroupPhotoChange}
//           />

//           {/* Edit group details */}
//           {editGroup.show && (
//             <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D4DB7]/10 backdrop-blur-sm">
//               <div className="w-80 rounded-2xl border border-[#d6d8ef] bg-white p-5 shadow-2xl">
//                 <div className="mb-3 flex items-center justify-between">
//                   <p className="font-semibold text-[#1a1a2e]">Edit group details</p>
//                   <button onClick={() => setEditGroup((p) => ({ ...p, show: false }))}>
//                     <FiX className="text-[#9090a8] hover:text-[#1a1a2e]" />
//                   </button>
//                 </div>

//                 {[
//                   { key: "name", label: "Group name" },
//                   { key: "subject", label: "Subject" },
//                 ].map(({ key, label }) => (
//                   <div key={key} className="mb-3">
//                     <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">{label}</p>
//                     <input
//                       value={editGroup[key]}
//                       onChange={(e) => setEditGroup((p) => ({ ...p, [key]: e.target.value }))}
//                       className="w-full rounded-xl border border-[#d6d8ef] px-3 py-2 text-sm text-[#1a1a2e] outline-none focus:border-[#3D4DB7] focus:bg-[#eef0fb]"
//                     />
//                   </div>
//                 ))}

//                 <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#b0b0c8]">About</p>
//                 <textarea
//                   rows={3}
//                   value={editGroup.bio}
//                   onChange={(e) => setEditGroup((p) => ({ ...p, bio: e.target.value }))}
//                   className="w-full resize-none rounded-xl border border-[#d6d8ef] px-3 py-2 text-sm text-[#1a1a2e] outline-none focus:border-[#3D4DB7] focus:bg-[#eef0fb]"
//                 />

//                 <div className="mt-4 flex gap-2">
//                   <button
//                     onClick={() => setEditGroup((p) => ({ ...p, show: false }))}
//                     className="flex-1 rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2 text-sm text-[#9090a8]"
//                   >
//                     Cancel
//                   </button>
//                   <button
//                     onClick={handleSaveGroupInfo}
//                     className="flex-1 rounded-xl bg-[#3D4DB7] py-2 text-sm font-semibold text-white hover:bg-[#3041a3]"
//                   >
//                     Save
//                   </button>
//                 </div>
//               </div>
//             </div>
//           )}

//           {/* Exit / Delete group confirm */}
//           {confirmAction && (
//             <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D4DB7]/10 backdrop-blur-sm">
//               <div className="w-72 rounded-2xl border border-[#d6d8ef] bg-white p-6 text-center shadow-2xl">
//                 <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-red-200 bg-red-50">
//                   {confirmAction === "delete" ? (
//                     <FiTrash2 size={18} className="text-red-400" />
//                   ) : (
//                     <FiLogOut size={18} className="text-red-400" />
//                   )}
//                 </div>
//                 <p className="mb-1 font-medium text-[#1a1a2e]">
//                   {confirmAction === "delete" ? "Delete this group?" : "Exit this group?"}
//                 </p>
//                 <p className="mb-4 text-xs text-[#9090a8]">
//                   {confirmAction === "delete"
//                     ? "Shob member r jonno group ar message muche jabe."
//                     : "Tumi ar ei group e message pabe na."}
//                 </p>
//                 <button
//                   onClick={handleConfirmAction}
//                   className="mb-2 w-full rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2.5 text-sm text-red-400 transition-colors hover:border-red-400/40"
//                 >
//                   {confirmAction === "delete" ? "Delete group" : "Exit group"}
//                 </button>
//                 <button
//                   onClick={() => setConfirmAction(null)}
//                   className="w-full rounded-xl py-2.5 text-sm text-[#b0b0c8] transition-colors hover:bg-[#eef0fb]"
//                 >
//                   Cancel
//                 </button>
//               </div>
//             </div>
//           )}

//           {/* ─── Context Menu ─── */}
//           {contextMenu.show && (
//             <div
//               ref={contextRef}
//               className="fixed z-50 min-w-[11rem] rounded-2xl border border-[#d6d8ef] bg-white p-2 shadow-xl"
//               style={{ left: contextMenu.x, top: contextMenu.y }}
//             >
//               <div
//                 className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#1a1a2e] transition-colors hover:bg-[#eef0fb]"
//                 onClick={copyFunction}
//               >
//                 <FiCopy size={15} /> Copy
//               </div>
//               <div
//                 className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#1a1a2e] transition-colors hover:bg-[#eef0fb]"
//                 onClick={starFunction}
//               >
//                 <FiStar size={15} /> {contextMenu.msg?.starred ? "Unstar" : "Star"}
//               </div>
//               <div className="my-1 h-px bg-[#d6d8ef]" />
//               <div
//                 className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-red-400 transition-colors hover:bg-[#eef0fb]"
//                 onClick={deleteFunction}
//               >
//                 <FiTrash2 size={15} /> Delete
//               </div>
//             </div>
//           )}

//           {/* ─── Delete Confirmation ─── */}
//           {delFunc && (
//             <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D4DB7]/10 backdrop-blur-sm">
//               <div className="w-72 rounded-2xl border border-[#d6d8ef] bg-white p-6 text-center shadow-2xl">
//                 <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-red-200 bg-red-50">
//                   <FiTrash2 size={18} className="text-red-400" />
//                 </div>
//                 <p className="mb-4 font-medium text-[#1a1a2e]">Delete this message?</p>
//                 {delIsMine ? (
//                   <>
//                     <button
//                       className="mb-2 w-full rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2.5 text-sm text-red-400 transition-colors hover:border-red-400/40"
//                       onClick={() => Delete("You")}
//                     >
//                       Delete for everyone
//                     </button>
//                     <button
//                       className="mb-2 w-full rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2.5 text-sm text-[#9090a8] transition-colors hover:border-[#3D4DB7]/40"
//                       onClick={() => Delete("Me")}
//                     >
//                       Delete for me
//                     </button>
//                   </>
//                 ) : (
//                   <button
//                     className="mb-2 w-full rounded-xl border border-[#d6d8ef] bg-[#eef0fb] py-2.5 text-sm text-[#9090a8] transition-colors hover:border-[#3D4DB7]/40"
//                     onClick={() => Delete("Me1")}
//                   >
//                     Delete for me
//                   </button>
//                 )}
//                 <button
//                   className="w-full rounded-xl py-2.5 text-sm text-[#b0b0c8] transition-colors hover:bg-[#eef0fb]"
//                   onClick={() => {
//                     setDelFunc(false);
//                     setDelTarget(null);
//                   }}
//                 >
//                   Cancel
//                 </button>
//               </div>
//             </div>
//           )}

//           {/* ─── Full Image Preview ─── */}
//           {selectedImage && (
//             <div
//               className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
//               onClick={() => setSelectedImage(null)}
//             >
//               <TransformWrapper
//                 initialScale={1}
//                 wheel={{ step: 0.1 }}
//                 pinch={{ step: 5 }}
//                 doubleClick={{ disabled: true }}
//               >
//                 <TransformComponent>
//                   <img
//                     src={selectedImage}
//                     alt="Full Size"
//                     className="max-h-full max-w-full rounded-xl"
//                   />
//                 </TransformComponent>
//               </TransformWrapper>
//             </div>
//           )}

//           {/* ─── Message Input Bar ─── */}
//           <div className="relative flex h-[4rem] items-center gap-2 px-1">
//             {file && (
//               <div className="absolute bottom-16 left-0 mb-2 flex items-center gap-2 rounded-xl border border-[#d6d8ef] bg-white p-2">
//                 <img
//                   src={filePreview}
//                   alt="Preview"
//                   className="h-10 w-10 rounded-lg object-cover"
//                 />
//                 <span className="max-w-[8rem] truncate text-sm text-[#1a1a2e]">{file.name}</span>
//                 <button onClick={clearFile}>
//                   <FiX size={18} className="text-[#9090a8] transition-colors hover:text-[#1a1a2e]" />
//                 </button>
//               </div>
//             )}

//             <button
//               onClick={() => fileInputRef.current?.click()}
//               className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d6d8ef] bg-[#eef0fb] text-[#3D4DB7] transition-colors hover:border-[#3D4DB7] hover:bg-[#3D4DB7] hover:text-white"
//             >
//               <FiPaperclip size={18} />
//             </button>

//             <input
//               type="file"
//               accept="image/*"
//               ref={fileInputRef}
//               className="hidden"
//               onChange={handleFileChange}
//             />

//             <textarea
//               ref={messageInputRef}
//               value={message}
//               onChange={handleChange}
//               placeholder="Type a message…"
//               className="flex-1 resize-none rounded-xl border border-[#d6d8ef] bg-white px-4 py-3 text-[0.95rem] leading-normal text-[#1a1a2e] outline-none transition-all placeholder-[#b0b0c8] focus:border-[#3D4DB7] focus:bg-[#eef0fb]"
//               rows={1}
//               style={{ minHeight: "42px", maxHeight: "120px" }}
//               onKeyDown={(e) => {
//                 if (e.key === "Enter" && !e.shiftKey) {
//                   e.preventDefault();
//                   sendMessage();
//                 }
//               }}
//             />

//             <button
//               onClick={sendMessage}
//               className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3D4DB7] text-white shadow-lg shadow-[#3D4DB7]/30 transition-all hover:bg-[#3041a3] active:scale-95"
//             >
//               <FiSend size={17} />
//             </button>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default GroupChatPage;