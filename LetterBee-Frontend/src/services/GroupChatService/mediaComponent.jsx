const MediaComponent = ({ messages, onOpen }) => {

    const images = messages.filter((m) => m.fileURL && m.fileType?.startsWith("image/"));
    if (!images.length) return <p className="p-6 text-center text-sm text-[#9090a8]">No media shared yet</p>;

    return (
        <div className="grid grid-cols-3 gap-2 p-4">
            {images.map((m) => (
                <img
                    key={m._id}
                    src={m.fileURL}
                    alt="media"
                    onClick={() => onOpen(m.fileURL)}
                    className="h-24 w-full cursor-pointer rounded-lg object-cover ring-1 ring-[#d6d8ef] transition hover:opacity-80"
                />
            ))}
        </div>
    );
};

export default MediaComponent;