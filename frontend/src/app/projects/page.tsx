"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "../components/Sidebar";
import { TopBar } from "../components/TopBar";
import { Folder, Calendar, FileText } from "lucide-react";
import { useRouter } from "next/navigation";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const token = localStorage.getItem("token");
        const res = await fetch(`${apiUrl}/projects`, {
          headers: token ? { "Authorization": `Bearer ${token}` } : {},
        });
        if (res.ok) {
          const data = await res.json();
          setProjects(data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProjects();
  }, []);

  const handleOpenProject = (id: number) => {
    localStorage.setItem("fileId", id.toString());
    router.push("/chat");
  };

  return (
    <div style={{ display: "flex", height: "100vh", background: "var(--color-bg)", overflow: "hidden" }}>
      <Sidebar />
      <main style={{ flex: 1, display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden" }}>
        <TopBar />
        
        <div style={{ 
          flex: 1, 
          overflowY: "auto", 
          padding: "var(--space-8)",
        }}>
          <div style={{ maxWidth: "1024px", margin: "0 auto" }}>
            
            <div style={{ marginBottom: "var(--space-8)", borderBottom: "1px solid var(--color-border)", paddingBottom: "var(--space-4)" }}>
              <h1 style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-2xl)", fontWeight: 700, marginBottom: "8px" }}>المشاريع والملفات</h1>
              <p style={{ color: "var(--color-fg-muted)", fontSize: "var(--text-sm)" }}>
                استعرض الملفات التي قمت برفعها وتوجه إلى المحادثات السابقة المرتبطة بها.
              </p>
            </div>

            {loading ? (
              <p style={{ color: "var(--color-fg-muted)" }}>جاري التحميل...</p>
            ) : projects.length === 0 ? (
              <div style={{ textAlign: "center", padding: "var(--space-12)", background: "var(--color-surface)", borderRadius: "8px", border: "1px dashed var(--color-border)" }}>
                <Folder size={48} color="var(--color-fg-muted)" style={{ margin: "0 auto", marginBottom: "var(--space-4)" }} />
                <h3 style={{ fontSize: "var(--text-lg)", fontWeight: 600, marginBottom: "8px" }}>لا توجد مشاريع</h3>
                <p style={{ color: "var(--color-fg-muted)", fontSize: "var(--text-sm)" }}>قم برفع بيانات جديدة من الصفحة الرئيسية لإنشاء مشروع.</p>
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "var(--space-6)" }}>
                {projects.map((p) => (
                  <div key={p.id} className="card-lift" style={{
                    background: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "8px",
                    padding: "var(--space-6)",
                    cursor: "pointer",
                    transition: "all 0.2s ease"
                  }} onClick={() => handleOpenProject(p.id)}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", marginBottom: "16px" }}>
                      <div style={{ padding: "10px", background: "var(--color-bg)", borderRadius: "8px", border: "1px solid var(--color-border)" }}>
                        <FileText size={24} color="var(--color-accent)" />
                      </div>
                      <div style={{ overflow: "hidden" }}>
                        <h3 style={{ fontSize: "var(--text-base)", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={p.filename}>
                          {p.filename}
                        </h3>
                        <span style={{ fontSize: "var(--text-xs)", color: "var(--color-fg-muted)", background: "var(--color-bg)", padding: "2px 8px", borderRadius: "12px", display: "inline-block", marginTop: "4px" }}>
                          {p.status === "processed" ? "مُعالج" : "قيد الانتظار"}
                        </span>
                      </div>
                    </div>
                    
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "var(--text-xs)", color: "var(--color-fg-muted)", borderTop: "1px solid var(--color-border)", paddingTop: "12px" }}>
                      <Calendar size={14} />
                      <span dir="ltr">
                        {new Date(p.created_at).toLocaleDateString("en-GB")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
