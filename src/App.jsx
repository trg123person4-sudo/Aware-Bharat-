import React, { useState } from "react";
import { SAMPLE_DEMO_REPORTS } from "./data/wards.js";
import { storage } from "./utils/storage.js";
import {
  GeminiKeyModal,
  GuidanceModal,
  Header,
  ProfileModal,
} from "./components/HeaderAndModals.jsx";
import { BottomNav } from "./components/BottomNav.jsx";
import { ReportWizard } from "./components/ReportWizard.jsx";
import { CityMapView } from "./components/CityMapView.jsx";
import { OverviewView } from "./components/OverviewView.jsx";
import { DossiersView } from "./components/DossiersView.jsx";
import { DossierPrintView } from "./components/DossierPrintView.jsx";
import { AwareBharatSahayak } from "./components/AwareBharatSahayak.jsx";

export function App() {
  const [profile, setProfile] = useState(() => storage.getProfile());
  const [reports, setReports] = useState(() => storage.getReports());
  const [geminiApiKey, setGeminiApiKey] = useState(() => storage.getGeminiApiKey());

  const [activeTab, setActiveTab] = useState("report");
  const [selectedReport, setSelectedReport] = useState(null);
  const [demoMapMode, setDemoMapMode] = useState(false);
  const [activeLocality, setActiveLocality] = useState(profile.locality);

  const [profileOpen, setProfileOpen] = useState(false);
  const [guidanceOpen, setGuidanceOpen] = useState(false);
  const [geminiOpen, setGeminiOpen] = useState(false);

  const handleSaveProfile = (next) => {
    const saved = storage.saveProfile(next);
    setProfile(saved);
    if (saved.locality) setActiveLocality(saved.locality);
  };

  const handleSaveGeminiKey = (val) => {
    storage.saveGeminiApiKey(val);
    setGeminiApiKey(storage.getGeminiApiKey());
  };

  const handleOpenGuidance = () => {
    storage.setSeenGuide();
    setGuidanceOpen(true);
  };

  const handleReportCreated = (report) => {
    setReports(storage.addReport(report));
  };

  const handleReportUpdated = (report) => {
    setReports(storage.updateReport(report));
    if (selectedReport?.id === report.id) setSelectedReport(report);
  };

  const handleDeleteReport = (id) => {
    setReports(storage.deleteReport(id));
    if (selectedReport?.id === id) setSelectedReport(null);
  };

  const handleClearAll = () => {
    storage.clearReports();
    setReports([]);
    setSelectedReport(null);
  };

  const handleLoadSampleIntoStorage = () => {
    const existingIds = new Set(reports.map((r) => r.id));
    const merged = [...SAMPLE_DEMO_REPORTS.filter((s) => !existingIds.has(s.id)), ...reports];
    storage.saveReports(merged);
    setReports(merged);
  };

  const handleChangeTab = (tab) => {
    setSelectedReport(null);
    if (tab !== "map") setDemoMapMode(false);
    setActiveTab(tab);
    window.scrollTo(0, 0);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        activeLocality={activeLocality}
        profile={profile}
        hasGeminiKey={Boolean(geminiApiKey)}
        onOpenGuidance={handleOpenGuidance}
        onOpenGeminiModal={() => setGeminiOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
      />

      <main className="flex-1">
        {selectedReport ? (
          <DossierPrintView report={selectedReport} onBack={() => setSelectedReport(null)} />
        ) : (
          <>
            {activeTab === "report" && (
              <ReportWizard
                profile={profile}
                reports={reports}
                geminiApiKey={geminiApiKey}
                onOpenProfile={() => setProfileOpen(true)}
                onOpenSampleMap={() => {
                  setDemoMapMode(true);
                  setActiveTab("map");
                  window.scrollTo(0, 0);
                }}
                onReportCreated={handleReportCreated}
                onReportUpdated={handleReportUpdated}
                onViewDossier={(rep) => setSelectedReport(rep)}
                onActiveLocalityChange={setActiveLocality}
              />
            )}

            {activeTab === "map" && (
              <CityMapView
                reports={reports}
                demoMode={demoMapMode}
                onToggleDemo={() => setDemoMapMode((v) => !v)}
                onSelectReport={(rep) => setSelectedReport(rep)}
              />
            )}

            {activeTab === "overview" && (
              <OverviewView
                reports={reports}
                onNewReport={() => handleChangeTab("report")}
                onSelectReport={(rep) => setSelectedReport(rep)}
                onLoadSampleData={handleLoadSampleIntoStorage}
              />
            )}

            {activeTab === "dossiers" && (
              <DossiersView
                reports={reports}
                onSelectReport={(rep) => setSelectedReport(rep)}
                onDeleteReport={handleDeleteReport}
                onClearAll={handleClearAll}
                onLoadSampleData={handleLoadSampleIntoStorage}
              />
            )}
          </>
        )}
      </main>

      {!selectedReport && (
        <BottomNav
          activeTab={activeTab}
          onChangeTab={handleChangeTab}
          reportCount={reports.length}
        />
      )}

      <AwareBharatSahayak profile={profile} reports={reports} />

      <ProfileModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={profile}
        onSave={handleSaveProfile}
      />

      <GuidanceModal isOpen={guidanceOpen} onClose={() => setGuidanceOpen(false)} />

      <GeminiKeyModal
        isOpen={geminiOpen}
        onClose={() => setGeminiOpen(false)}
        apiKey={geminiApiKey}
        onSave={handleSaveGeminiKey}
      />
    </div>
  );
}

export default App;
