const FilesComponent = ({ messages }) => {

    const files = messages.filter((m) => m.fileURL && !m.fileType?.startsWith("image/"));
    if (!files.length) return <p className="p-6 text-center text-sm text-[#9090a8]">No files shared yet</p>;

    return (
        <div className="space-y-2 p-4">
            {files.map((m) => (
                <a
                    key={m._id}
                    href={m.fileURL}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate rounded-xl border border-[#d6d8ef] bg-[#eef0fb] px-3 py-2 text-sm text-[#1a1a2e] transition-colors hover:border-[#3D4DB7]/40"
                >
                    📄 {m.fileName}
                </a>
            ))}
        </div>
    );
};

export default FilesComponent;