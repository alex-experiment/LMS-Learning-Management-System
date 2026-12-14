import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { X, Trash2, Edit2, User, Book, Star } from "lucide-react";
import { db } from "../../config/firebase";

export default function AddTopStudentModal({ open, onClose }) {
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [marks, setMarks] = useState("");
  const [grade, setGrade] = useState("");
  const [instructor, setInstructor] = useState("");
  const [image, setImage] = useState("");
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState([]);
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    const q = query(collection(db, "TopStudents"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setStudents(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, []);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!marks.trim() && !grade.trim()) {
      alert("Please provide either Marks or a Grade for the student.");
      return;
    }

    setLoading(true);

    const parsedMarks = marks.trim()
      ? isNaN(Number(marks.trim()))
        ? marks.trim()
        : Number(marks.trim())
      : "";

    const studentData = {
      name,
      subject,
      marks: parsedMarks,
      grade: grade.trim(),
      instructor,
      image,
      createdAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, "TopStudents", editingId), studentData);
        setEditingId(null);
      } else {
        await addDoc(collection(db, "TopStudents"), studentData);
      }
      setName("");
      setSubject("");
      setMarks("");
      setGrade("");
      setInstructor("");
      setImage("");
    } catch (err) {
      console.error(err);
      alert("Operation failed");
    }

    setLoading(false);
  };

  const handleEdit = (s) => {
    setEditingId(s.id);
    setName(s.name || "");
    setSubject(s.subject || "");
    setMarks(
      s.marks !== undefined && s.marks !== null ? String(s.marks) : ""
    );
    setGrade(s.grade || "");
    setInstructor(s.instructor || "");
    setImage(s.image || "");
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this student?")) return;
    await deleteDoc(doc(db, "TopStudents", id));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-0 sm:px-3 sm:py-6">
      <div className="w-full h-full sm:h-auto sm:max-w-4xl bg-white sm:rounded-2xl shadow-xl overflow-hidden flex flex-col sm:max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b sticky top-0 bg-white z-10 font-bold">
          <h2 className="text-lg flex items-center gap-2 text-slate-900">
            <Star className="text-yellow-500" size={20} />
            Top Students Management
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="text-slate-500 hover:text-black" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {/* Form */}
          <form
            onSubmit={handleSubmit}
            className="grid gap-4 p-6 border-b bg-slate-50/30 md:grid-cols-2"
          >
            {/* Name */}
            <div className="relative md:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">Student Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Student Name"
                  required
                  className="w-full rounded-xl border border-slate-200 pl-10 pr-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                />
              </div>
            </div>

            {/* Subject */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Subject</label>
              <div className="relative">
                <Book className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject (e.g. Mathematics)"
                  required
                  className="w-full rounded-xl border border-slate-200 pl-10 pr-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                />
              </div>
            </div>

            {/* Instructor */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Instructor</label>
              <input
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
                placeholder="Instructor Name"
                required
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
              />
            </div>

            {/* Marks */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Marks <span className="text-slate-400 font-normal">(Optional if Grade is set)</span>
              </label>
              <input
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
                placeholder="e.g. 95 or 98%"
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
              />
            </div>

            {/* Grade */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Grade <span className="text-slate-400 font-normal">(Optional if Marks is set)</span>
              </label>
              <input
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                placeholder="e.g. A+, 9A, Distinction"
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
              />
            </div>

            {/* Image URL */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">Photo Image URL</label>
              <input
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="Image URL (e.g. https://...)"
                required
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
              />
            </div>

            {/* Buttons */}
            <div className="flex flex-col sm:flex-row justify-end gap-3 md:col-span-2">
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setName("");
                    setSubject("");
                    setMarks("");
                    setGrade("");
                    setInstructor("");
                    setImage("");
                  }}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl border border-slate-200 font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
              )}
              <button
                disabled={loading}
                className="w-full sm:w-auto flex items-center justify-center gap-2 bg-blue-600 text-white px-8 py-2.5 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-60 transition-all active:scale-95 shadow-md"
              >
                {editingId ? "Update Student" : "Add Student"}
              </button>
            </div>
          </form>

          {/* Students List */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {students.length === 0 && (
              <p className="text-center text-slate-400 text-sm">
                No students added yet
              </p>
            )}

            {students.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 hover:shadow-md transition"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={s.image}
                    alt={s.name}
                    className="w-16 h-16 rounded-full object-cover border shadow-sm"
                  />
                  <div>
                    <h3 className="font-semibold text-slate-900">{s.name}</h3>
                    <p className="text-sm text-slate-600">{s.subject}</p>
                    <p className="text-sm text-slate-600">
                      Instructor: {s.instructor}
                    </p>
                    <p className="text-xs font-semibold text-blue-600 mt-1">
                      {s.marks !== undefined && s.marks !== null && s.marks !== ""
                        ? `Marks: ${s.marks}${typeof s.marks === "number" ? "%" : ""}`
                        : ""}
                      {s.marks && s.grade ? " • " : ""}
                      {s.grade ? `Grade: ${s.grade}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 self-end sm:self-start">
                  <button
                    onClick={() => handleEdit(s)}
                    className="p-2 rounded-lg hover:bg-slate-100 transition"
                    title="Edit"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    onClick={() => handleDelete(s.id)}
                    className="p-2 rounded-lg hover:bg-red-50 text-red-600 transition"
                    title="Delete"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
