import { useState } from 'react';

const defaultWelcome = 'Welcome to SEAWAVE - your reef sentinel on the surface and below.';

export function WelcomeBoard({ user, devices, onAddDevice, onSelectDevice }) {
  const [deviceId, setDeviceId] = useState('');

  return (
    <main className="page page-welcome">
      <section className="welcome-panel glass-card">
        <div>
          <p>{defaultWelcome}</p>
          <h2>Design your reef monitoring fleet with fast device onboarding.</h2>
        </div>
        <div className="welcome-actions">
          <div className="device-entry glass-card">
            <h3>Enter a device ID to begin</h3>
            <input
              value={deviceId}
              placeholder="Device ID"
              onChange={(e) => setDeviceId(e.target.value.toUpperCase())}
            />
            <button className="btn btn-primary" disabled={!deviceId.trim()} onClick={() => {
              onAddDevice(deviceId.trim());
              setDeviceId('');
            }}>
              Register device
            </button>
          </div>
          {devices.length > 0 && (
            <div className="device-list glass-card">
              <h3>Devices registered to {user.username}</h3>
              <ul>
                {devices.map((device) => (
                  <li key={device.id}>
                    <button type="button" onClick={() => onSelectDevice(device.id)}>
                      {device.name} - {device.id}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
