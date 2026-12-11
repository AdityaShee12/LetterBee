const LinksComponent = ({ messages }) => {
    
const urlRegex = /(https?:\/\/[^\s]+)/g;

    const links = messages.flatMap((m) => (m.message || "").match(urlRegex) || []);
    if (!links.length) return <p className="p-6 text-center text-sm text-[#9090a8]">No links shared yet</p>;

    return (
        <div className="space-y-2 p-4">
            {links.map((l, i) => (
                <a
                    key={i}
                    href={l}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate rounded-xl border border-[#d6d8ef] bg-[#eef0fb] px-3 py-2 text-sm text-[#3D4DB7] transition-colors hover:bg-[#d6d8ef]"
                >
                    {l}
                </a>
            ))}
        </div>
    );
};

export default LinksComponent;