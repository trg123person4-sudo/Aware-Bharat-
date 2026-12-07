import React from "react";
import { Camera, FolderArchive, LayoutDashboard, Map as MapIcon } from "lucide-react";

export function BottomNav({ activeTab, onChangeTab, reportCount }) {
  const navBtnClass = (isActive) =>
    `flex flex-col items-center justify-center py-1.5 px-3 rounded-2xl transition min-w-[68px] ${
      isActive
        ? "bg-[#fff4eb] text-[#0a2463] font-extrabold shadow-xs border border-[#ff671f]/30"
        : "text-slate-600 hover:text-[#0a2463] font-semibold"
    }`;

  return (
    <nav
      aria-label="Primary navigation"
      className="cm-bottom-nav fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-[#0a2463]/15 shadow-2xl no-print"
    >
      <div className="max-w-lg mx-auto px-3 py-2 flex items-center justify-around">
        <button
          type="button"
          onClick={() => onChangeTab("overview")}
          className={navBtnClass(activeTab === "overview")}
        >
          <div className="relative">
            <LayoutDashboard className="w-5 h-5" />
            {reportCount > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-[#ff671f] text-white text-[10px] font-black rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                {reportCount}
              </span>
            )}
          </div>
          <span className="text-[11px] mt-0.5">Overview</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab("map")}
          className={navBtnClass(activeTab === "map")}
        >
          <MapIcon className="w-5 h-5" />
          <span className="text-[11px] mt-0.5">City Map</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab("report")}
          aria-label="Report Grievance"
          className="relative -top-3.5 flex flex-col items-center group"
        >
          <div
            className={`w-14 h-14 rounded-full flex items-center justify-center shadow-xl border-4 border-white transition-transform group-hover:scale-105 active:scale-95 ${
              activeTab === "report"
                ? "bg-gradient-to-tr from-[#051336] via-[#0a2463] to-[#143d99] text-[#ff9933]"
                : "bg-[#0a2463] text-white"
            }`}
          >
            <Camera className="w-6 h-6" />
          </div>
          <span className="text-[11px] font-black text-[#051336] -mt-0.5">Report</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab("dossiers")}
          className={navBtnClass(activeTab === "dossiers")}
        >
          <FolderArchive className="w-5 h-5" />
          <span className="text-[11px] mt-0.5">Dossiers</span>
        </button>
      </div>
    </nav>
  );
}
