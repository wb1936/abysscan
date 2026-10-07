// Notepad over world fs text files: open, edit, save (fs write), save as (fs touch).
import React, { useEffect, useRef, useState } from "react";
import { childrenOf, emit, fileText, getNode, isImage, newId, uniqueName, useWorld, winPath } from "../../../ocean/world-helpers";
import { Btn, Dialog, Fa, OceanApp, useContextMenu } from "./ocean/ui";
import "./ocean/notepad.scss";

const FilePicker = ({ world, mode, initialFolder, initialName, onPick, onClose }) => {
  const [folder, setFolder] = useState(initialFolder || "documents");
  const [name, setName] = useState(initialName || "Untitled.txt");
  const [picked, setPicked] = useState(null);
  const list = childrenOf(world, folder).filter((n) => n.kind === "folder" || (n.kind === "file" && !isImage(n)));
  const up = getNode(world, folder) && getNode(world, folder).parentId;
  const ok = () => {
    if (mode === "open") return picked && onPick(picked);
    const v = name.trim();
    if (!v || /[\\/:*?"<>|]/.test(v)) return;
    onPick({ folder, name: /\.[a-z0-9]+$/i.test(v) ? v : `${v}.txt` });
  };
  return (
    <Dialog
      title={mode === "open" ? "Open" : "Save as"}
      onClose={onClose}
      actions={
        <>
          <Btn primary onClick={ok} disabled={mode === "open" && !picked}>
            {mode === "open" ? "Open" : "Save"}
          </Btn>
          <Btn onClick={onClose}>Cancel</Btn>
        </>
      }
    >
      <div className="oc-row">
        <Btn subtle icon="faArrowUp" disabled={!up} onClick={() => setFolder(up)} title="Up" />
        <span className="np-path oc-ellipsis">{winPath(world, folder)}</span>
      </div>
      <div className="np-picker oc-scroll">
        {list.map((n) => (
          <div
            key={n.id}
            className="np-pick"
            data-sel={picked === n.id}
            onClick={() => (n.kind === "folder" ? setFolder(n.id) : (setPicked(n.id), setName(n.name)))}
            onDoubleClick={() => n.kind === "file" && onPick(n.id)}
          >
            <Fa i={n.kind === "folder" ? "faFolder" : "faFileLines"} reg={n.kind !== "folder"} className={n.kind === "folder" ? "np-folder" : "oc-accent-text"} />
            <span className="oc-ellipsis">{n.name}</span>
          </div>
        ))}
        {!list.length ? <div className="oc-faint np-none">No text files here</div> : null}
      </div>
      {mode === "save" ? <input className="oc-input" value={name} onChange={(e) => setName(e.target.value)} aria-label="File name" /> : null}
    </Dialog>
  );
};

const NotepadApp = ({ win }) => {
  const world = useWorld();
  const [fileId, setFileId] = useState(null);
  const [text, setText] = useState("");
  const [dirty, setDirty] = useState(false);
  const [picker, setPicker] = useState(null);
  const [wrap, setWrap] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [caret, setCaret] = useState([1, 1]);
  const [openMenu, menu] = useContextMenu();
  const ref = useRef(null);
  const node = fileId && getNode(world, fileId);
  const saved = node ? fileText(world, node) : "";
  const payloadFile = win && win.payload && win.payload.fileId;

  const load = (id) => {
    const n = getNode(world, id);
    if (!n) return;
    setFileId(id);
    setText(fileText(world, n));
    setDirty(false);
  };
  useEffect(() => {
    if (payloadFile) load(payloadFile);
  }, [payloadFile]);
  // Reflect external writes (another app, the parent or a scene) while there are no local edits.
  useEffect(() => {
    if (!dirty && node) setText(saved);
  }, [saved]);

  const save = () => {
    if (!node || node.trashed) return setPicker("save");
    emit({ kind: "fs", op: "write", id: node.id, text });
    setDirty(false);
  };
  const saveAs = ({ folder, name }) => {
    const id = newId("f");
    emit({ kind: "fs", op: "touch", id, parentId: folder, name: uniqueName(world, folder, name), mime: "text/plain", text });
    setFileId(id);
    setDirty(false);
    setPicker(null);
  };
  const fresh = () => (setFileId(null), setText(""), setDirty(false));
  const insert = (s) => {
    const el = ref.current;
    const [a, b] = [el.selectionStart, el.selectionEnd];
    setText(text.slice(0, a) + s + text.slice(b));
    setDirty(true);
  };
  const trackCaret = (e) => {
    const before = e.target.value.slice(0, e.target.selectionStart).split("\n");
    setCaret([before.length, before[before.length - 1].length + 1]);
  };
  const keys = (e) => {
    if (!e.ctrlKey) return;
    const k = e.key.toLowerCase();
    if (k === "s") (e.preventDefault(), e.shiftKey ? setPicker("save") : save());
    else if (k === "o") (e.preventDefault(), setPicker("open"));
    else if (k === "n") (e.preventDefault(), fresh());
  };

  const fileName = node ? node.name : "Untitled";
  const menus = {
    File: [
      { label: "New", icon: "faFile", onClick: fresh },
      { label: "Open…", icon: "faFolderOpen", onClick: () => setPicker("open") },
      { label: "Save", icon: "faFloppyDisk", onClick: save },
      { label: "Save as…", icon: "faFloppyDisk", onClick: () => setPicker("save") },
      { sep: true },
      { label: "Show in File Explorer", icon: "faFolder", onClick: () => emit({ kind: "open-app", app: "files", payload: { fileId: node.id } }), disabled: !node || !world.installed.includes("files") },
    ],
    Edit: [
      { label: "Select all", icon: "faICursor", onClick: () => ref.current && (ref.current.focus(), ref.current.select()) },
      { label: "Time/Date", icon: "faClock", onClick: () => insert(new Date().toLocaleString("en-US")) },
    ],
    View: [
      { label: "Zoom in", icon: "faMagnifyingGlassPlus", onClick: () => setZoom(Math.min(300, zoom + 10)) },
      { label: "Zoom out", icon: "faMagnifyingGlassMinus", onClick: () => setZoom(Math.max(50, zoom - 10)) },
      { label: "Restore default zoom", icon: "faMagnifyingGlass", onClick: () => setZoom(100) },
      { label: wrap ? "Word wrap: on" : "Word wrap: off", icon: "faTextWidth", onClick: () => setWrap(!wrap) },
    ],
  };

  return (
    <OceanApp className="np-app" onKeyDown={keys}>
      <div className="oc-col oc-grow">
        <div className="np-tabs oc-row">
          <div className="np-tab" title={node ? winPath(world, node.id) : "Untitled"}>
            <Fa i="faFileLines" reg />
            <span className="oc-ellipsis">{fileName}</span>
            {dirty ? <span className="np-dot" title="Unsaved changes" /> : null}
          </div>
          <button type="button" className="np-new" title="New tab" onClick={fresh}>
            <Fa i="faPlus" />
          </button>
        </div>
        <div className="np-menubar oc-row">
          {Object.entries(menus).map(([label, items]) => (
            <div key={label} className="np-menu" onClick={(e) => openMenu(e, items)}>
              {label}
            </div>
          ))}
        </div>
        <textarea
          ref={ref}
          className="np-text oc-grow"
          data-wrap={wrap}
          style={{ fontSize: `${(14 * zoom) / 100}px` }}
          value={text}
          spellCheck={false}
          onChange={(e) => (setText(e.target.value), setDirty(true), trackCaret(e))}
          onKeyUp={trackCaret}
          onClick={trackCaret}
        />
        <div className="np-status oc-row">
          <span>
            Ln {caret[0]}, Col {caret[1]}
          </span>
          <span>{text.length} characters</span>
          <div className="oc-grow" />
          <span>{zoom}%</span>
          <span>Windows (CRLF)</span>
          <span>UTF-8</span>
        </div>
      </div>
      {picker ? (
        <FilePicker
          world={world}
          mode={picker}
          initialFolder={node ? node.parentId : "documents"}
          initialName={node ? node.name : "Untitled.txt"}
          onClose={() => setPicker(null)}
          onPick={(v) => (picker === "open" ? (load(v), setPicker(null)) : saveAs(v))}
        />
      ) : null}
      {menu}
    </OceanApp>
  );
};


export default NotepadApp;
