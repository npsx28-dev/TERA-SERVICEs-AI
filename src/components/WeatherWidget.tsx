import React from 'react';
import { CloudSun, CloudRain, Sun } from 'lucide-react';

const MOCK_WEATHER = [
  { day: 'Today', temp: '28°C', condition: 'Sunny', icon: <Sun size={24} className="text-amber-500" /> },
  { day: 'Tomorrow', temp: '26°C', condition: 'Cloudy', icon: <CloudSun size={24} className="text-gray-400" /> },
  { day: 'Next Day', temp: '25°C', condition: 'Rain', icon: <CloudRain size={24} className="text-blue-500" /> },
];

const WeatherWidget: React.FC = () => {
  return (
    <div className="bg-surface border border-border p-6 rounded-2xl">
      <h4 className="font-bold mb-4 text-ink">3-Day Forecast</h4>
      <div className="flex gap-4">
        {MOCK_WEATHER.map((w, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-2 p-3 bg-bg rounded-xl">
            <span className="text-xs font-bold text-muted">{w.day}</span>
            {w.icon}
            <span className="text-sm font-bold text-ink">{w.temp}</span>
            <span className="text-[10px] text-muted">{w.condition}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default WeatherWidget;
