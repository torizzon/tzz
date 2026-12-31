import { useCallback, useEffect, useState } from 'react';
import { LoadingScreen } from './components/LoadingScreen';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { HomeView } from './components/views/HomeView';
import { AssistantView } from './components/views/AssistantView';
import { DevicesView } from './components/views/DevicesView';
import { AutomationsView } from './components/views/AutomationsView';
import { MusicView } from './components/views/MusicView';
import { IntegrationsView } from './components/views/IntegrationsView';
import { ProfilesView } from './components/views/ProfilesView';
import { SettingsView } from './components/views/SettingsView';
import {
  AutomationRecord,
  DeviceRecord,
  ProfileRecord,
  SectionId,
  SystemStatus
} from './types/tzz';

export function App() {
  const [booted, setBooted] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>('home');
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [activeProfile, setActiveProfile] = useState<ProfileRecord | null>(null);
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [automations, setAutomations] = useState<AutomationRecord[]>([]);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    const [allProfiles, currentProfile, status] = await Promise.all([
      window.tzz.profiles.list(),
      window.tzz.profiles.getActive(),
      window.tzz.system.getStatus()
    ]);

    setProfiles(allProfiles);
    setActiveProfile(currentProfile);
    setSystemStatus(status);

    if (currentProfile) {
      const [profileDevices, profileAutomations] = await Promise.all([
        window.tzz.devices.list(currentProfile.id),
        window.tzz.automations.list(currentProfile.id)
      ]);
      setDevices(profileDevices);
      setAutomations(profileAutomations);
    }
  }, []);

  useEffect(() => {
    if (booted) {
      loadWorkspaceData();
    }
  }, [booted, loadWorkspaceData]);

  const handleSwitchProfile = async (id: string) => {
    await window.tzz.profiles.setActive(id);
    setActiveSection('home');
    await loadWorkspaceData();
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-void text-ink-primary overflow-hidden">
      {!booted && <LoadingScreen onComplete={() => setBooted(true)} />}

      {activeProfile && (
        <>
          <TitleBar activeProfileName={activeProfile.name} />
          <div className="flex-1 flex overflow-hidden">
            <Sidebar
              activeSection={activeSection}
              onSelectSection={setActiveSection}
              profiles={profiles}
              activeProfile={activeProfile}
              onSwitchProfile={handleSwitchProfile}
            />

            <main className="flex-1 overflow-y-auto p-8 bg-void">
              {activeSection === 'home' && (
                <HomeView
                  profile={activeProfile}
                  devices={devices}
                  automations={automations}
                  systemStatus={systemStatus}
                  onNavigate={setActiveSection}
                />
              )}
              {activeSection === 'assistant' && <AssistantView />}
              {activeSection === 'devices' && (
                <DevicesView
                  profileId={activeProfile.id}
                  devices={devices}
                  onRefresh={loadWorkspaceData}
                />
              )}
              {activeSection === 'automations' && (
                <AutomationsView
                  profileId={activeProfile.id}
                  devices={devices}
                  automations={automations}
                  onRefresh={loadWorkspaceData}
                />
              )}
              {activeSection === 'music' && <MusicView />}
              {activeSection === 'integrations' && <IntegrationsView />}
              {activeSection === 'profiles' && (
                <ProfilesView
                  profiles={profiles}
                  activeProfile={activeProfile}
                  onRefresh={loadWorkspaceData}
                />
              )}
              {activeSection === 'settings' && <SettingsView />}
            </main>
          </div>
        </>
      )}
    </div>
  );
}

export default App;


