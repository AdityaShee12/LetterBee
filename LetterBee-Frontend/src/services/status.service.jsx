import { useEffect, useState, useRef } from "react";
import { useSelector } from "react-redux";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import { statusAPI } from "../api/api.js";
import { createPortal } from "react-dom";

const StatusUpload = () => {

  const [statuses, setStatuses] = useState([]);
  const [userStatus, setUserStatus] = useState([]);
  const [userLastFile, setUserLastFile] = useState(null);
  const [friendStatus, setFriendStatus] = useState(true);
  const [friendLastFile, setFriendLastFile] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { user } = useSelector((state) => state.user);
  const [userStatusCount, setUserStatusCount] = useState(false);
  const [friendStatusCount, setFriendStatusCount] = useState(false);
  const [statusCount, setStatusCount] = useState(false);
  const fileInputRef = useRef(null);
  const [selectUserStatus, setSelectUserStatus] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [zoom1, setZoom1] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [file, setFile] = useState(null);
  const currentFile =
    selectedFiles && selectedFiles.length > 0
      ? selectedFiles[currentIndex]
      : null;
  const videoRef = useRef();
  const [isVideo, setIsVideo] = useState(false);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);

  const [trimmedBlob, setTrimmedBlob] = useState(null);
  const [loading, setLoading] = useState(false);
  const [frames, setFrames] = useState([]);
  // ffmpeg ager protita render e notun toiri hoto, tai useRef e rakha holo.
  const ffmpegRef = useRef(new FFmpeg());

  const [userId, setUserId] = useState();
  const [userName, setUserName] = useState();
  const [avatar, setAvatar] = useState();
  const [uploading, setUpLoading] = useState(false);

  const loadingFunc = () => {
    setUpLoading(true);
  };

  useEffect(() => {
    if (!user) return;

    const { _id, userName, avatar } = user;

    setUserId(_id);
    setUserName(userName);
    setAvatar(avatar);
  }, [user]);

  useEffect(() => {

    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // zoom bondho hole friend list abar dekhano
  useEffect(() => {
    if (!zoom) setFriendStatus(true);
  }, [zoom]);

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (!selected) return;

    const url = URL.createObjectURL(selected);
    setFile(selected);
    setPreviewUrl(url);

    if (selected.type.startsWith("video/")) {
      setIsVideo(true);
      setFrames([]);
      setTrimmedBlob(null);

      // duration/start/end set kora
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => {
        setDuration(v.duration);
        setStart(0);
        setEnd(Math.floor(v.duration));
      };
      v.src = url;
    } else {
      setIsVideo(false);
      setTrimmedBlob(null);
    }

    // same file abar select korle onChange fire hoy na, tai input reset
    e.target.value = "";
  };

  /* ================= FRAME EXTRACTION ================= */
  const extractFrames = async (url, videoDuration) => {
    const video = document.createElement("video");
    video.src = url;
    video.crossOrigin = "anonymous";

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    const thumbs = [];

    for (let t = 0; t < videoDuration; t += 1) {
      await new Promise((res) => {
        video.currentTime = t;
        video.onseeked = res;
      });

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      thumbs.push(canvas.toDataURL("image/jpeg"));
    }

    setFrames(thumbs);
  };

  /* ================= TRIM VIDEO ================= */
  const handleTrim = async () => {
    if (!file) return;
    if (end <= start) return alert("End time start time er cheye boro hote hobe");
    setLoading(true);

    try {
      const ffmpeg = ffmpegRef.current;
      if (!ffmpeg.loaded) {
        await ffmpeg.load({
          coreURL: "https://unpkg.com/@ffmpeg/core@0.12.6/dist/ffmpeg-core.js",
        });
      }
      await ffmpeg.writeFile("input.mp4", await fetchFile(file));

      // "-c copy" keyframe e kete jay, tai re-encode kora holo
      await ffmpeg.exec([
        "-ss",
        `${start}`,
        "-i",
        "input.mp4",
        "-t",
        `${end - start}`,
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-c:a",
        "aac",
        "output.mp4",
      ]);

      const data = await ffmpeg.readFile("output.mp4");
      const blob = new Blob([data], { type: "video/mp4" });

      setTrimmedBlob(blob);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (err) {
      console.error(err);
      alert("Trim failed");
    } finally {
      setLoading(false);
    }
  };

  /* ================= UPLOAD ================= */
  const handleUpload = async () => {
    const uploadFile = isVideo ? trimmedBlob : file;
    if (!uploadFile) return alert("Trim video first");

    loadingFunc();

    const formData = new FormData();

    // trim kora Blob er filename thake na, tai File banano holo (backend/multer er jonno)
    const finalFile =
      uploadFile instanceof File
        ? uploadFile
        : new File([uploadFile], "status.mp4", { type: "video/mp4" });

    formData.append("status", finalFile);
    formData.append("userId", userId);
    formData.append("userName", userName);

    try {
      const res = await statusAPI.postStatus(formData,);
      console.log("Res", res);

      // response shape duita handle kora holo
      const d = res.data;

      setUserStatus(d);
      setFile(null);
      setPreviewUrl(null);
      setFrames([]);
      setTrimmedBlob(null);
      setIsVideo(false);
    } catch (err) {
      alert("Upload failed");
      console.error(err);
    } finally {
      setUpLoading(false);
    }
  };

  // IMAGE STATUS AUTO TIMER (Friend status list)
  useEffect(() => {

    let timer;

    if (
      zoom1 &&
      selectedFiles &&
      selectedFiles[currentIndex] &&
      !selectedFiles[currentIndex]?.endsWith(".mp4") &&
      !selectedFiles[currentIndex]?.includes("video")
    ) {

      timer = setTimeout(() => {
        if (currentIndex === selectedFiles.length - 1) {
          setZoom1(false);
          setSelectedFiles(null);
        } else {
          setCurrentIndex((prev) => prev + 1);
        }
      }, 5000);
    }

    return () => clearTimeout(timer);

  }, [zoom1, currentIndex, selectedFiles]);

  // VIDEO STATUS AUTO TIMER (Friend status list)
  useEffect(() => {
    let timer;
    if (
      zoom1 &&
      selectedFiles &&
      (selectedFiles[currentIndex]?.endsWith(".mp4") ||
        selectedFiles[currentIndex]?.includes("video"))
    ) {
      timer = setTimeout(() => {
        if (currentIndex === selectedFiles.length - 1) {
          setZoom1(false);
          setSelectedFiles(null);
        } else {
          setCurrentIndex((prev) => prev + 1);
        }
      }, 10000);
    }
    return () => clearTimeout(timer);
  }, [zoom1, currentIndex, selectedFiles]);

  // IMAGE STATUS AUTO TIMER (USER status list)
  useEffect(() => {
    let timer;
    if (
      zoom &&
      selectedFile &&
      !selectedFile?.endsWith(".mp4") &&
      !selectedFile?.includes("video")
    ) {
      timer = setTimeout(() => {
        setZoom(false);
        setSelectedFile(null);
      }, 5000);
    }

    return () => clearTimeout(timer); // cleanup
  }, [zoom, selectedFile]);

  // VIDEO STATUS AUTO TIMER (USER status list)
  useEffect(() => {
    let timer;
    if (
      zoom &&
      selectedFile &&
      (selectedFile?.endsWith(".mp4") || selectedFile?.includes("video"))
    ) {
      timer = setTimeout(() => {
        setZoom(false);
        setSelectedFile(null);
      }, 10000);
    }
    return () => clearTimeout(timer); // cleanup
  }, [zoom, selectedFile]);

  // Trim controls (light theme)
  const trimControls = file && isVideo && !trimmedBlob ? (
    <div className="flex flex-wrap items-center gap-2 text-slate-600 text-sm bg-white border border-slate-200 rounded-2xl px-3 py-2 shadow-sm">
      <span>Start</span>
      <input
        type="number"
        min={0}
        max={Math.floor(duration)}
        value={start}
        onChange={(e) => setStart(Number(e.target.value))}
        className="w-16 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 outline-none focus:border-[#4337e6]"
      />
      <span>End</span>
      <input
        type="number"
        min={0}
        max={Math.ceil(duration)}
        value={end}
        onChange={(e) => setEnd(Number(e.target.value))}
        className="w-16 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 outline-none focus:border-[#4337e6]"
      />
      <button
        onClick={handleTrim}
        disabled={loading}
        className="px-4 h-8 rounded-xl bg-[#4337e6] hover:bg-[#382dd0] disabled:opacity-60 text-white font-semibold transition-colors">
        {loading ? "Trimming..." : "Trim"}
      </button>
    </div>
  ) : null;

  // User's status
  useEffect(() => {
    if (userStatus && userStatus.length > 0) {

      const lastStatus = userStatus[userStatus.length - 1];

      if (lastStatus) {
        setUserStatusCount(true);
        setUserLastFile(lastStatus);
      }
    } else {
      setUserStatusCount(false);
      setUserLastFile(null);
    }
  }, [userStatus]);

  // Friend's status
  useEffect(() => {
    if (statuses) {
      setFriendStatusCount(true);
    }
  }, [statuses]);

  // fetch user and friend's status
  useEffect(() => {
    if (!userId) return;

    const statusShow = async () => {
      try {
        const response = await statusAPI.getStatus(userId);
        console.log("RES", response);

        if (response) {
          setUserStatus(response?.data?.usersData || []);
          setStatuses(response?.data?.friendsData || []);
        }
      } catch (error) {
        console.log("Error", error);
      }
    };

    statusShow();
  }, [userId]);

  return (
    <div className="h-screen overflow-y-auto bg-[#f4f5fa] text-slate-800 pt-[3rem] lg:pl-[4rem]">
      {/* progress bar animation for the status viewer */}
      <style>{`@keyframes statusProgress { from { width: 0%; } to { width: 100%; } }`}</style>

      <div className="max-w-md mx-auto px-4 pb-6">
        {/* ─── Header ─── */}
        <div className="mt-4 mb-4 bg-white border border-slate-100 rounded-2xl shadow-sm px-5 py-4">
          <h1 className="text-xl font-bold text-slate-800">Status</h1>
        </div>

        {/* ─── My Status row ─── */}
        <div className="bg-white border border-slate-100 rounded-2xl shadow-sm px-4 py-4">
          <div className="flex items-center gap-4">
            <div>
              {userStatusCount ? (
                <div className="flex">
                  {selectUserStatus ? (

                    <div>
                      {/* Zoom modal */}

                      {zoom && selectedFile ? (
                        createPortal(
                          <div className="fixed inset-0 bg-indigo-950/80 backdrop-blur-sm z-[9999] flex flex-col items-center p-4 gap-3">

                            {/* Top Card: Progress + User + Close */}
                            <div className="w-full max-w-md bg-white rounded-2xl shadow-lg px-4 py-3">

                              <div className="flex gap-1">
                                <div className="h-[3px] flex-1 rounded-full bg-slate-200 overflow-hidden">
                                  <div
                                    key={selectedFile}
                                    className="h-full bg-[#4337e6]"
                                    style={{
                                      animation: `statusProgress ${selectedFile?.endsWith(".mp4") ||
                                          selectedFile?.includes("video") ? 10 : 5
                                        }s linear forwards`,
                                    }}
                                  />
                                </div>
                              </div>

                              <div className="flex items-center justify-between mt-3">

                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center text-slate-400">
                                    {avatar ? (
                                      <img
                                        src={avatar}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                    ) : "+"}
                                  </div>

                                  <div>
                                    <div className="text-sm font-semibold text-slate-800">
                                      My Status
                                    </div>

                                    <div className="text-xs text-slate-400">
                                      {userName}
                                    </div>
                                  </div>
                                </div>

                                <button
                                  className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors text-lg"
                                  onClick={() => {
                                    setZoom(false);
                                    setSelectedFile(null);
                                  }}
                                >
                                  ✕
                                </button>
                              </div>
                            </div>

                            {/* Status Image / Video */}
                            <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
                              {selectedFile?.endsWith(".mp4") ||
                                selectedFile?.includes("video") ? (
                                <TransformWrapper
                                  initialScale={1}
                                  wheel={{ step: 0.1 }}
                                  pinch={{ step: 5 }}
                                  doubleClick={{ disabled: true }}
                                >
                                  <TransformComponent
                                    wrapperStyle={{
                                      maxWidth: "100%",
                                      maxHeight: "75vh",
                                    }}
                                  >
                                    <video
                                      src={selectedFile}
                                      className="max-w-full max-h-[75vh] object-contain rounded-2xl"
                                      autoPlay
                                      muted
                                      loop
                                    />
                                  </TransformComponent>
                                </TransformWrapper>
                              ) : (
                                <TransformWrapper
                                  initialScale={1}
                                  wheel={{ step: 0.1 }}
                                  pinch={{ step: 5 }}
                                >
                                  <TransformComponent
                                    wrapperStyle={{
                                      maxWidth: "100%",
                                      maxHeight: "75vh",
                                    }}
                                  >
                                    <img
                                      src={selectedFile}
                                      alt="status"
                                      className="max-w-full max-h-[75vh] object-contain rounded-2xl"
                                    />
                                  </TransformComponent>
                                </TransformWrapper>

                              )}

                            </div>
                          </div>,
                          document.body
                        )
                      ) : (
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center gap-3">
                            {/* Upload Button */}
                            <div className="relative">
                              <label
                                htmlFor="status"
                                className="w-[3.5rem] h-[3.5rem] rounded-full bg-slate-100 border border-slate-200 hover:bg-slate-200 transition-colors text-slate-400 overflow-hidden cursor-pointer flex items-center justify-center"
                              >
                                {previewUrl ? (
                                  file?.type.startsWith("video/") ? (
                                    <video
                                      src={previewUrl}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <img
                                      src={previewUrl}
                                      alt="preview"
                                      className="w-full h-full object-cover"
                                    />
                                  )
                                ) : avatar ? (
                                  <img
                                    src={avatar}
                                    alt=""
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  "+"
                                )}
                                <input
                                  type="file"
                                  id="status"
                                  accept="image/*,video/*"
                                  ref={fileInputRef}
                                  onChange={handleFileChange}
                                  className="hidden"
                                />
                              </label>
                              <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#4337e6] border-2 border-white text-white text-sm leading-none flex items-center justify-center font-bold">
                                +
                              </span>
                            </div>

                            {/* Upload Button */}
                            {file && (
                              uploading ? (
                                <div className="w-10 h-10 border-4 border-[#4337e6] border-dashed rounded-full animate-spin" />
                              ) : (
                                <div
                                  className="px-5 h-9 rounded-xl bg-[#4337e6] hover:bg-[#382dd0] text-white text-sm font-semibold cursor-pointer flex items-center justify-center shadow-sm transition-colors"
                                  onClick={handleUpload}
                                >
                                  Upload
                                </div>
                              )
                            )}
                          </div>
                          {/* Trim Controls */}
                          {trimControls}

                          {/* User's Uploaded Statuses List */}
                          {userStatusCount &&
                            selectUserStatus &&
                            userStatus?.length > 0 && (
                              <div className="mt-4">
                                <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-2 px-1">
                                  Your updates
                                </div>

                                <div className="flex flex-col gap-2">
                                  {userStatus?.map((file, index) => (
                                    <div
                                      key={index}
                                      className="flex items-center gap-3 bg-white border border-slate-100 rounded-2xl shadow-sm px-4 py-3 hover:bg-slate-50 cursor-pointer transition-colors"
                                      onClick={() => {
                                        setZoom(true);
                                        setSelectedFile(file);
                                        setFriendStatus(false);
                                      }}
                                    >
                                      <div className="w-[3.5rem] h-[3.5rem] rounded-full border-2 border-[#4337e6] p-[2px] shrink-0">
                                        <div className="w-full h-full rounded-full overflow-hidden bg-slate-100">
                                          {file.endsWith(".mp4") ||
                                            file.includes("video") ? (
                                            <video
                                              src={file}
                                              className="w-full h-full object-cover"
                                              muted
                                            />
                                          ) : (
                                            <img
                                              src={file}
                                              alt=""
                                              className="w-full h-full object-cover"
                                            />
                                          )}
                                        </div>
                                      </div>

                                      <div>
                                        <div className="text-[0.95rem] font-semibold text-slate-800">
                                          Status {index + 1}
                                        </div>

                                        <div className="text-sm text-slate-400">
                                          {file.endsWith(".mp4") ||
                                            file.includes("video") ? "Video" : "Photo"}
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                        </div>
                      )}
                    </div>
                  ) : (
                    // Last status thumbnail
                    <div
                      className="flex items-center gap-3 w-full cursor-pointer"
                      onClick={() => setSelectUserStatus(true)}
                    >
                      {/* Status Image */}
                      <div className="w-14 h-14 flex-shrink-0 rounded-full border-2 border-[#4337e6] p-[2px]">
                        <div className="w-full h-full rounded-full overflow-hidden bg-slate-100">
                          {userLastFile && (
                            userLastFile?.endsWith(".mp4") || userLastFile?.includes("video") ? (
                              <video
                                src={userLastFile}
                                className="w-full h-full object-cover"
                                muted
                                loop
                              />
                            ) : (
                              <img
                                src={userLastFile}
                                alt="status"
                                className="w-full h-full object-cover"
                              />
                            )
                          )}
                        </div>
                      </div>

                      {/* My Status Details */}
                      <div className="flex-1 min-w-0">
                        <div className="text-base font-semibold text-slate-800">
                          My Status
                        </div>

                        <div className="text-sm text-slate-400">
                          {userStatusCount
                            ? `${userStatus?.length || 0} update${userStatus?.length === 1 ? "" : "s"} · tap to view`
                            : "Tap + to add status update"}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                // No status yet — upload prompt
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <label
                        htmlFor="status"
                        className="w-[3.5rem] h-[3.5rem] rounded-full bg-slate-100 border border-slate-200
                                   hover:bg-slate-200 transition-colors text-slate-400
                                   overflow-hidden cursor-pointer flex items-center justify-center">
                        {previewUrl ? (
                          file?.type.startsWith("video/") ? (
                            <video src={previewUrl} className="w-full h-full object-cover" />
                          ) : (
                            <img src={previewUrl} alt="preview" className="w-full h-full object-cover" />
                          )
                        ) : avatar ? (
                          <img src={avatar} alt="" className="w-full h-full object-cover" />
                        ) : (
                          "+"
                        )}
                        <input type="file" id="status" accept="image/*,video/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
                      </label>
                      <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#4337e6] border-2 border-white text-white text-sm leading-none flex items-center justify-center font-bold">
                        +
                      </span>
                    </div>

                    {file && (
                      uploading ? (
                        <div className="w-10 h-10 border-4 border-[#4337e6] border-dashed rounded-full animate-spin"></div>
                      ) : (
                        <div
                          className="px-5 h-9 rounded-xl bg-[#4337e6] hover:bg-[#382dd0] text-white text-sm font-semibold
                                     cursor-pointer flex items-center justify-center shadow-sm transition-colors"
                          onClick={handleUpload}>
                          Upload
                        </div>
                      )
                    )}
                  </div>
                  {trimControls}
                  {/* "My Status" label */}
                  <div className="flex-1 min-w-0">
                    <div className="text-[1rem] font-semibold text-slate-800">My Status</div>
                    <div className="text-sm text-slate-400">
                      {userStatusCount
                        ? `${userStatus?.length || 0} update${userStatus?.length === 1 ? "" : "s"} · tap to view`
                        : "Tap + to add status update"}
                    </div>
                  </div>
                </div>
              )}
            </div>


          </div>
        </div>



        {/* ─── Friend's Status ─── */}
        {
          friendStatus && (
            <div className="mt-5">
              <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-2 px-1">
                Recent updates
              </div>

              {/* Friend status zoom modal */}
              {zoom1 && selectedFiles?.length > 0 && selectedFiles[currentIndex] ? (
                <div className="fixed inset-0 bg-indigo-950/80 backdrop-blur-sm z-[9999] flex flex-col items-center p-4 gap-3">
                  {/* top card: segmented progress + close */}
                  <div className="w-full max-w-md bg-white rounded-2xl shadow-lg px-4 py-3">
                    <div className="flex gap-1">
                      {selectedFiles.map((_, i) => (
                        <div key={i} className="h-[3px] flex-1 rounded-full bg-slate-200 overflow-hidden">
                          {i < currentIndex && <div className="h-full w-full bg-[#4337e6]" />}
                          {i === currentIndex && (
                            <div
                              key={`${currentIndex}-${selectedFiles[currentIndex]}`}
                              className="h-full bg-[#4337e6]"
                              style={{
                                animation: `statusProgress ${selectedFiles[currentIndex]?.endsWith(".mp4") ||
                                  selectedFiles[currentIndex]?.includes("video")
                                  ? 10
                                  : 5
                                  }s linear forwards`,
                              }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between mt-3">
                      <div className="text-sm font-semibold text-slate-800">
                        {currentIndex + 1} / {selectedFiles.length}
                      </div>
                      <button
                        className="w-9 h-9 flex items-center justify-center rounded-xl
                                 bg-slate-100 text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors text-lg"
                        onClick={() => { setZoom1(false); setSelectedFiles(null); }}>
                        ✕
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
                    {selectedFiles[currentIndex]?.endsWith(".mp4") || selectedFiles[currentIndex]?.includes("video") ? (
                      <div className="cursor-grab">
                        <TransformWrapper initialScale={1} wheel={{ step: 0.1 }} pinch={{ step: 5 }}>
                          <TransformComponent>
                            <video src={selectedFiles[currentIndex]} className="max-w-full max-h-[75vh] object-contain rounded-2xl" controls autoPlay muted />
                          </TransformComponent>
                        </TransformWrapper>
                      </div>
                    ) : (
                      <div className="cursor-grab">
                        <TransformWrapper initialScale={1} wheel={{ step: 0.1 }} pinch={{ step: 5 }}>
                          <TransformComponent>
                            <img src={selectedFiles[currentIndex]} alt="status" className="max-w-full max-h-[75vh] object-contain rounded-2xl" />
                          </TransformComponent>
                        </TransformWrapper>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  {statuses?.length > 0 && (
                    <div className="flex flex-col gap-2">
                      {statuses.map((status, index) => {
                        const lastFile = status?.statuses?.[status?.statuses?.length - 1];
                        return lastFile ? (
                          <div
                            key={index}
                            className="flex items-center gap-4 bg-white border border-slate-100 rounded-2xl shadow-sm px-4 py-3 hover:bg-slate-50 cursor-pointer transition-colors"
                            onClick={() => { setZoom1(true); setSelectedFiles(status?.statuses); setCurrentIndex(0); }}>
                            <div className="w-14 h-14 rounded-full border-2 border-[#4337e6] p-[2px] shrink-0">
                              <div className="w-full h-full rounded-full overflow-hidden bg-slate-100">
                                {lastFile?.endsWith(".mp4") || lastFile?.includes("video") ? (
                                  <video src={lastFile} className="w-full h-full object-cover" muted loop />
                                ) : (
                                  <img src={lastFile} alt="status" className="w-full h-full object-cover" />
                                )}
                              </div>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-[1rem] font-semibold text-slate-800 truncate">
                                {status?.friendName}
                              </div>
                              <div className="text-sm text-slate-400">
                                {status?.statuses?.length} update{status?.statuses?.length === 1 ? "" : "s"}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div key={index} className="px-4 py-3 text-sm text-slate-400 italic">
                            No friend's status available
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        }
      </div >
    </div >
  );
};

export default StatusUpload;

// import { useEffect, useState, useRef } from "react";
// import axios from "axios";
// import { useSelector } from "react-redux";
// import { BACKEND_API } from "../api/Backend_API.js";
// import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
// import { FFmpeg } from "@ffmpeg/ffmpeg";
// import { fetchFile } from "@ffmpeg/util";
// import { statusAPI } from "../api/api.js";

// const StatusUpload = () => {
//   const [statuses, setStatuses] = useState([]);
//   const [userStatus, setUserStatus] = useState([]);
//   const [userLastFile, setUserLastFile] = useState(null);
//   const [friendStatus, setFriendStatus] = useState(true);
//   const [friendLastFile, setFriendLastFile] = useState(null);
//   const [isModalOpen, setIsModalOpen] = useState(false);
//   const { user } = useSelector((state) => state.user);
//   const [userStatusCount, setUserStatusCount] = useState(false);
//   const [friendStatusCount, setFriendStatusCount] = useState(false);
//   const [statusCount, setStatusCount] = useState(false);
//   const fileInputRef = useRef(null);
//   const [selectUserStatus, setSelectUserStatus] = useState(false);
//   const [zoom, setZoom] = useState(false);
//   const [zoom1, setZoom1] = useState(false);
//   const [selectedFiles, setSelectedFiles] = useState(null);
//   const [selectedFile, setSelectedFile] = useState(null);
//   const [previewUrl, setPreviewUrl] = useState(null);
//   const [currentIndex, setCurrentIndex] = useState(0);
//   const [file, setFile] = useState(null);
//   const currentFile =
//     selectedFiles && selectedFiles.length > 0
//       ? selectedFiles[currentIndex]
//       : null;
//   const videoRef = useRef();
//   const [isVideo, setIsVideo] = useState(false);
//   const [duration, setDuration] = useState(0);
//   const [start, setStart] = useState(0);
//   const [end, setEnd] = useState(0);

//   const [trimmedBlob, setTrimmedBlob] = useState(null);
//   const [loading, setLoading] = useState(false);
//   const [frames, setFrames] = useState([]);
//   const ffmpeg = new FFmpeg();

//   const [userId, setUserId] = useState();
//   const [userName, setUserName] = useState();
//   const [avatar, setAvatar] = useState();
//   const [uploading, setUpLoading] = useState(false);

//   const loadingFunc = () => {
//     setUpLoading(true);
//   };

//   useEffect(() => {
//     if (!user) return;

//     const { _id, userName, avatar } = user;

//     setUserId(_id);
//     setUserName(userName);
//     setAvatar(avatar);
//   }, [user]);

//   useEffect(() => {
//     console.log(previewUrl);
//   }, [previewUrl]);

//   useEffect(() => {

//     return () => {
//       if (previewUrl) {
//         URL.revokeObjectURL(previewUrl);
//       }
//     };
//   }, [previewUrl]);

//   const handleFileChange = (e) => {
//     const selected = e.target.files[0];
//     if (!selected) return;

//     setFile(selected);
//     setPreviewUrl(URL.createObjectURL(selected));

//     if (selected.type.startsWith("video/")) {
//       setIsVideo(true);
//       setFrames([]);
//       setTrimmedBlob(null);
//     } else {
//       setIsVideo(false);
//     }
//   };

//   /* ================= FRAME EXTRACTION ================= */
//   const extractFrames = async (url, videoDuration) => {
//     const video = document.createElement("video");
//     video.src = url;
//     video.crossOrigin = "anonymous";

//     const canvas = document.createElement("canvas");
//     const ctx = canvas.getContext("2d");

//     const thumbs = [];

//     for (let t = 0; t < videoDuration; t += 1) {
//       await new Promise((res) => {
//         video.currentTime = t;
//         video.onseeked = res;
//       });

//       canvas.width = video.videoWidth;
//       canvas.height = video.videoHeight;
//       ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

//       thumbs.push(canvas.toDataURL("image/jpeg"));
//     }

//     setFrames(thumbs);
//   };

//   /* ================= TRIM VIDEO ================= */
//   const handleTrim = async () => {
//     if (!file) return;
//     setLoading(true);
//     if (!ffmpeg.loaded) {
//       await ffmpeg.load({
//         coreURL: "https://unpkg.com/@ffmpeg/core@0.12.6/dist/ffmpeg-core.js",
//       });
//     }
//     await ffmpeg.writeFile("input.mp4", await fetchFile(file));

//     await ffmpeg.exec([
//       "-i",
//       "input.mp4",
//       "-ss",
//       `${start}`,
//       "-to",
//       `${end}`,
//       "-c",
//       "copy",
//       "output.mp4",
//     ]);

//     const data = await ffmpeg.readFile("output.mp4");
//     const blob = new Blob([data.buffer], { type: "video/mp4" });

//     setTrimmedBlob(blob);
//     setPreviewUrl(URL.createObjectURL(blob));
//     setLoading(false);
//   };

//   /* ================= UPLOAD ================= */
//   const handleUpload = async () => {
//     loadingFunc();

//     const uploadFile = isVideo ? trimmedBlob : file;
//     if (!uploadFile) return alert("Trim video first");

//     const formData = new FormData();

//     formData.append("status", uploadFile);
//     formData.append("userId", userId);
//     formData.append("userName", userName);

//     try {
//       const res = await statusAPI.postStatus(formData,);

//       setUserStatus(res.data.data);
//       setFile(null);
//       setPreviewUrl(null);
//       setFrames([]);
//       setTrimmedBlob(null);
//       setUpLoading(false);
//     } catch (err) {
//       alert("Upload failed");
//       console.error(err);
//     }
//   };

//   // User's status
//   useEffect(() => {
//     if (userStatus && userStatus.length > 0) {

//       const lastStatus = userStatus[userStatus.length - 1];

//       if (lastStatus) {
//         setUserStatusCount(true);
//         setUserLastFile(lastStatus);
//       }
//     } else {
//       setUserStatusCount(false);
//       setUserLastFile(null);
//     }
//   }, [userStatus]);

//   // Friend's status
//   useEffect(() => {
//     if (statuses) {
//       setFriendStatusCount(true);
//     }
//   }, [statuses]);

//   // fetch user and friend's status
//   useEffect(() => {
//     const statusShow = async () => {
//       try {
//         console.log("UID", userId, userName);

//         const response = await statusAPI.getStatus(userId);

//         const data = response;
//         if (data) {
//           console.log("Status_data", data.data.data);
//           setUserStatus(data.data.data.usersData || []);
//           setStatuses(data.data.data.friendsData || []);
//         }
//       } catch (error) {
//         console.log("Error", error);
//       }
//     };
//     statusShow();
//   }, [userId]);

//   // IMAGE STATUS AUTO TIMER (Friend status list)
//   useEffect(() => {

//     let timer;

//     if (zoom1 && selectedFiles && selectedFiles[currentIndex]) {

//       timer = setTimeout(() => {
//         if (currentIndex === selectedFiles.length - 1) {
//           setZoom1(false);
//           setSelectedFiles(null);
//         } else {
//           setCurrentIndex((prev) => prev + 1);
//         }
//       }, 5000);
//     }

//     return () => clearTimeout(timer);

//   }, [zoom1, currentIndex, selectedFiles]);

//   // VIDEO STATUS AUTO TIMER (Friend status list)
//   useEffect(() => {
//     let timer;
//     if (
//       zoom1 &&
//       selectedFiles &&
//       (selectedFiles[currentIndex]?.endsWith(".mp4") ||
//         selectedFiles[currentIndex]?.includes("video"))
//     ) {
//       timer = setTimeout(() => {
//         if (currentIndex === selectedFiles.length - 1) {
//           setZoom1(false);
//           setSelectedFiles(null);
//         } else {
//           setCurrentIndex((prev) => prev + 1);
//         }
//       }, 10000);
//     }
//     return () => clearTimeout(timer);
//   }, [zoom1, currentIndex, selectedFiles]);

//   // IMAGE STATUS AUTO TIMER (USER status list)
//   useEffect(() => {
//     let timer;
//     if (
//       zoom &&
//       selectedFile &&
//       !selectedFile?.endsWith(".mp4") &&
//       !selectedFile?.includes("video")
//     ) {
//       timer = setTimeout(() => {
//         setZoom(false);
//         setSelectedFile(null);
//       }, 5000);
//     }
//     return () => clearTimeout(timer); // cleanup
//   }, [zoom, selectedFile]);

//   // VIDEO STATUS AUTO TIMER (USER status list)
//   useEffect(() => {
//     let timer;
//     if (
//       zoom &&
//       selectedFile &&
//       (selectedFile?.endsWith(".mp4") || selectedFile?.includes("video"))
//     ) {
//       timer = setTimeout(() => {
//         setZoom(false);
//         setSelectedFile(null);
//       }, 10000);
//     }
//     return () => clearTimeout(timer); // cleanup
//   }, [zoom, selectedFile]);

//   return (
//     <div className="mt-4 px-4 pt-[3rem] lg:pl-[4rem]">
//       {/* Modal for preview */}
//       {/* If atleast one status uploaded by user */}
//       <div className="flex gap-3">
//         <div>
//           {userStatusCount ? (
//             <div className="flex">
//               {selectUserStatus ? (
//                 <div>
//                   {/* Zoom modal */}
//                   {zoom && selectedFile ? (
//                     <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-[9999]">
//                       <div className="relative max-w-full max-h-full">
//                         {selectedFile?.endsWith(".mp4") || selectedFile?.includes("video") ? (
//                           <TransformWrapper initialScale={1} wheel={{ step: 0.1 }} pinch={{ step: 5 }} doubleClick={{ disabled: true }}>
//                             <TransformComponent>
//                               <video src={selectedFile} className="max-w-full max-h-screen object-contain" autoPlay muted />
//                             </TransformComponent>
//                           </TransformWrapper>
//                         ) : (
//                           <div className="cursor-grab">
//                             <TransformWrapper initialScale={1} wheel={{ step: 0.1 }} pinch={{ step: 5 }}>
//                               <TransformComponent>
//                                 <img src={selectedFile} alt="status" className="max-w-full max-h-screen object-contain" />
//                               </TransformComponent>
//                             </TransformWrapper>
//                           </div>
//                         )}
//                         <button
//                           className="absolute top-2 right-2 w-9 h-9 flex items-center justify-center
//                                      rounded-xl bg-white/10 border border-white/10 text-white/60
//                                      hover:text-white hover:bg-white/20 transition-colors font-bold text-xl"
//                           onClick={() => { setZoom(false); setSelectedFile(null); }}>
//                           ✕
//                         </button>
//                       </div>
//                     </div>
//                   ) : (
//                     <div className="flex flex-col gap-5">
//                       <div className="flex gap-4">
//                         {/* Upload button */}
//                         <label
//                           htmlFor="status"
//                           className="w-[3.5rem] h-[3.5rem] rounded-full bg-white/5 border border-white/10
//                                      hover:bg-white/10 transition-colors shadow-lg text-white/50
//                                      hover:text-white overflow-hidden cursor-pointer flex items-center justify-center">
//                           {previewUrl ? (
//                             file.type.startsWith("video/") ? (
//                               <video src={previewUrl} className="w-full h-full object-cover" />
//                             ) : (
//                               <img src={previewUrl} alt="preview" className="w-full h-full object-cover" />
//                             )
//                           ) : (
//                             "+"
//                           )}
//                           <input type="file" id="status" accept="image/,video/" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
//                         </label>

//                         {file && (
//                           uploading ? (
//                             <div className="w-12 h-12 border-4 border-[#4337e6] border-dashed rounded-full animate-spin"></div>
//                           ) : (
//                             <div
//                               className="w-20 h-9 rounded-xl mt-[0.6rem] ml-[0.3rem] bg-slate-800 border border-slate-700
//                                          hover:border-orange-500/40 text-orange-400 text-sm font-semibold cursor-pointer
//                                          flex items-center justify-center transition-colors"
//                               onClick={handleUpload}>
//                               Upload
//                             </div>
//                           )
//                         )}
//                       </div>

//                       {/* User's uploaded statuses list */}
//                       {userStatus?.length > 0 && (
//                         <div className="flex flex-col gap-3">
//                           {userStatus?.map((file, index) => (
//                             <div
//                               key={index}
//                               onClick={() => { setZoom(true); setSelectedFile(file); setFriendStatus(false); }}>
//                               {file.endsWith(".mp4") || file.includes("video") ? (
//                                 <video src={file} controls className="w-[3.5rem] h-[3.5rem] rounded-full cursor-pointer ring-2 ring-orange-500/40" />
//                               ) : (
//                                 <img src={file} alt="" className="w-[3.5rem] h-[3.5rem] rounded-full cursor-pointer ring-2 ring-orange-500/40" />
//                               )}
//                             </div>
//                           ))}
//                         </div>
//                       )}
//                     </div>
//                   )}
//                 </div>
//               ) : (
//                 // Last status thumbnail
//                 <div
//                   className="w-14 h-14 rounded-full border-2 border-orange-500/60 overflow-hidden cursor-pointer"
//                   onClick={() => setSelectUserStatus(true)}>
//                   {userLastFile && (
//                     userLastFile?.endsWith(".mp4") || userLastFile?.includes("video") ? (
//                       <video src={userLastFile} className="w-full h-full object-cover" muted loop />
//                     ) : (
//                       <img src={userLastFile} alt="status" className="w-full h-full object-cover" />
//                     )
//                   )}
//                 </div>
//               )}
//             </div>
//           ) : (
//             // No status yet — upload prompt
//             <div className="flex gap-4">
//               <label
//                 htmlFor="status"
//                 className="w-[3.5rem] h-[3.5rem] rounded-full bg-white/5 border border-white/10
//                            hover:bg-white/10 transition-colors shadow-lg text-white/50
//                            hover:text-white overflow-hidden cursor-pointer flex items-center justify-center">
//                 {previewUrl ? (
//                   file.type.startsWith("video/") ? (
//                     <video src={previewUrl} className="w-full h-full object-cover" />
//                   ) : (
//                     <img src={previewUrl} alt="preview" className="w-full h-full object-cover" />
//                   )
//                 ) : (
//                   "+"
//                 )}
//                 <input type="file" id="status" accept="image/,video/" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
//               </label>

//               {file && (
//                 <div
//                   className="w-20 h-9 rounded-xl mt-[0.6rem] ml-[0.3rem] bg-slate-800 border border-slate-700
//                              hover:border-orange-500/40 text-orange-400 text-sm font-semibold cursor-pointer
//                              flex items-center justify-center transition-colors"
//                   onClick={handleUpload}>
//                   Upload
//                 </div>
//               )}
//             </div>
//           )}
//         </div>

//         {/* "My Status" label */}
//         <div className="my-3 text-[0.95rem] font-semibold text-slate-100">My Status</div>
//       </div>

//       {/* ─── Friend's Status ─── */}
//       {friendStatus && (
//         <div>
//           <div className="my-4 text-[0.95rem] font-semibold text-slate-100">Friend's status</div>

//           {/* Friend status zoom modal */}
//           {zoom1 && selectedFiles?.length > 0 && selectedFiles[currentIndex] ? (
//             <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-[9999]">
//               <div className="relative max-w-full max-h-full">
//                 {selectedFiles[currentIndex]?.endsWith(".mp4") || selectedFiles[currentIndex]?.includes("video") ? (
//                   <div className="cursor-grab">
//                     <TransformWrapper initialScale={1} wheel={{ step: 0.1 }} pinch={{ step: 5 }}>
//                       <TransformComponent>
//                         <video src={selectedFiles[currentIndex]} className="max-w-full max-h-screen object-contain" controls autoPlay muted />
//                       </TransformComponent>
//                     </TransformWrapper>
//                   </div>
//                 ) : (
//                   <div className="cursor-grab">
//                     <TransformWrapper initialScale={1} wheel={{ step: 0.1 }} pinch={{ step: 5 }}>
//                       <TransformComponent>
//                         <img src={selectedFiles[currentIndex]} alt="status" className="max-w-full max-h-screen object-contain" />
//                       </TransformComponent>
//                     </TransformWrapper>
//                   </div>
//                 )}
//                 <button
//                   className="absolute top-2 right-2 w-9 h-9 flex items-center justify-center
//                              rounded-xl bg-white/10 border border-white/10 text-white/60
//                              hover:text-white hover:bg-white/20 transition-colors text-xl"
//                   onClick={() => { setZoom1(false); setSelectedFiles(null); }}>
//                   ✕
//                 </button>
//               </div>
//             </div>
//           ) : (
//             <div className="gap-4 mt-4">
//               {statuses?.length > 0 && (
//                 <div className="flex flex-col gap-3">
//                   {statuses.map((status, index) => {
//                     const lastFile = status?.statuses?.[status?.statuses?.length - 1];
//                     return lastFile ? (
//                       <div key={index} className="flex items-center gap-3">
//                         <div
//                           className="w-14 h-14 rounded-full border-2 border-orange-500/60 overflow-hidden cursor-pointer"
//                           onClick={() => { setZoom1(true); setSelectedFiles(status?.statuses); setCurrentIndex(0); }}>
//                           {lastFile?.endsWith(".mp4") || lastFile?.includes("video") ? (
//                             <video src={lastFile} className="w-full h-full object-cover" muted loop />
//                           ) : (
//                             <img src={lastFile} alt="status" className="w-full h-full object-cover" />
//                           )}
//                         </div>
//                         <div className="text-[0.95rem] font-semibold text-slate-100">
//                           {status?.friendName}
//                         </div>
//                       </div>
//                     ) : (
//                       <div className="text-sm text-slate-500 italic">
//                         No friend's status available
//                       </div>
//                     );
//                   })}
//                 </div>
//               )}
//             </div>
//           )}
//         </div>
//       )}
//     </div>
//   );
// };

// export default StatusUpload;