import React, { useState, useEffect, useCallback } from 'react';
import { Flight, FlightStatus, Notification as AppNotification } from './types';
import { Header } from './components/Header';
import { FlightCard } from './components/FlightCard';
import { NotificationList } from './components/NotificationList';
import { analyzeDelays } from './services/geminiService';
import { Clock, Plane, AlertCircle, RefreshCw, Search, BellRing, CalendarDays, X, Smartphone, Share, Menu, MoreVertical } from 'lucide-react';

// Helper to create dates relative to now
const getToday = () => new Date();
const getTomorrow = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date;
};

const today = getToday();
const tomorrow = getTomorrow();

const createDate = (baseDate: Date, hours: number, minutes: number) => {
  const d = new Date(baseDate);
  d.setHours(hours, minutes, 0, 0);
  return d;
};

// Mock data initialization for TODAY and TOMORROW
const INITIAL_FLIGHTS: Flight[] = [
  // --- TODAY'S FLIGHTS ---
  {
    id: 't1',
    flightNumber: 'SU1450',
    airline: 'Aeroflot',
    origin: 'Москва (SVO)',
    scheduledTime: createDate(today, 10, 15),
    estimatedTime: createDate(today, 10, 15),
    status: FlightStatus.LANDED,
    terminal: 'A',
    gate: '1'
  },
  {
    id: 't2',
    flightNumber: 'S72601',
    airline: 'S7 Airlines',
    origin: 'Москва (DME)',
    scheduledTime: createDate(today, 14, 30),
    estimatedTime: createDate(today, 15, 15), // Delayed
    status: FlightStatus.DELAYED,
    terminal: 'A',
    gate: '2'
  },
  {
    id: 't3',
    flightNumber: 'KV105',
    airline: 'KrasAvia',
    origin: 'Красноярск (KJA)',
    scheduledTime: createDate(today, 16, 0),
    estimatedTime: createDate(today, 16, 0),
    status: FlightStatus.APPROACHING,
    terminal: 'B',
    gate: '1'
  },
  {
    id: 't4',
    flightNumber: 'DP445',
    airline: 'Pobeda',
    origin: 'Москва (VKO)',
    scheduledTime: createDate(today, 23, 45),
    estimatedTime: createDate(today, 23, 45),
    status: FlightStatus.SCHEDULED,
    terminal: 'B',
    gate: '4'
  },

  // --- TOMORROW'S FLIGHTS ---
  {
    id: 'tm1',
    flightNumber: 'N4310',
    airline: 'Nordwind',
    origin: 'Санкт-Петербург (LED)',
    scheduledTime: createDate(tomorrow, 5, 20),
    estimatedTime: createDate(tomorrow, 5, 20),
    status: FlightStatus.SCHEDULED,
    terminal: 'A',
    gate: '3'
  },
  {
    id: 'tm2',
    flightNumber: 'SU1452',
    airline: 'Aeroflot',
    origin: 'Москва (SVO)',
    scheduledTime: createDate(tomorrow, 10, 15),
    estimatedTime: createDate(tomorrow, 10, 15),
    status: FlightStatus.SCHEDULED,
    terminal: 'A',
    gate: '1'
  },
  {
    id: 'tm3',
    flightNumber: 'S72603',
    airline: 'S7 Airlines',
    origin: 'Новосибирск (OVB)',
    scheduledTime: createDate(tomorrow, 12, 40),
    estimatedTime: createDate(tomorrow, 12, 40),
    status: FlightStatus.SCHEDULED,
    terminal: 'B',
    gate: '2'
  },
  {
    id: 'tm4',
    flightNumber: 'E4591',
    airline: 'Nordwind',
    origin: 'Сочи (AER)',
    scheduledTime: createDate(tomorrow, 19, 20),
    estimatedTime: createDate(tomorrow, 19, 20),
    status: FlightStatus.SCHEDULED,
    terminal: 'A',
    gate: '5'
  }
];

export default function App() {
  const [flights, setFlights] = useState<Flight[]>(INITIAL_FLIGHTS);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedFlight, setSelectedFlight] = useState<Flight | null>(null);
  const [airportSummary, setAirportSummary] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  // Check notification permission on mount
  useEffect(() => {
    if ('Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  // PWA Install Prompt Listener
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  // Update current time clock
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Add a notification (In-app + System)
  const addNotification = (message: string, type: 'warning' | 'info' | 'success') => {
    const newNote: AppNotification = {
      id: Math.random().toString(36).substring(7),
      message,
      type,
      timestamp: new Date(),
    };
    setNotifications(prev => [...prev, newNote]);
  };

  const requestNotificationAccess = async () => {
    if (!('Notification' in window)) {
        alert('Этот браузер не поддерживает уведомления');
        return;
    }
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
    if (permission === 'granted') {
        new Notification("Уведомления включены", {
            body: "Вы будете получать оповещения о задержках рейсов",
            icon: "https://cdn-icons-png.flaticon.com/512/723/723955.png"
        });
    }
  };

  const sendSystemNotification = (title: string, body: string) => {
    if (notificationPermission === 'granted') {
        try {
            new Notification(title, {
                body: body,
                icon: "https://cdn-icons-png.flaticon.com/512/723/723955.png"
            });
        } catch (e) {
            console.error("Notification error", e);
        }
    }
  };

  // Simulator: Trigger a random delay
  const simulateDelay = useCallback(() => {
    setFlights(prevFlights => {
      const scheduledFlights = prevFlights.filter(f => f.status === FlightStatus.SCHEDULED || f.status === FlightStatus.APPROACHING);
      
      if (scheduledFlights.length === 0) return prevFlights;

      const randomFlightIndex = Math.floor(Math.random() * scheduledFlights.length);
      const flightToDelay = scheduledFlights[randomFlightIndex];
      
      // Don't delay if already landed/cancelled
      if (flightToDelay.status === FlightStatus.LANDED || flightToDelay.status === FlightStatus.CANCELLED) return prevFlights;

      const delayMinutes = 45 + Math.floor(Math.random() * 120);
      const newTime = new Date(flightToDelay.estimatedTime.getTime() + delayMinutes * 60000);

      const msg = `Рейс ${flightToDelay.flightNumber} (${flightToDelay.origin}) задерживается на ${delayMinutes} мин.`;
      
      // Trigger both internal and system notification
      addNotification(msg, 'warning');
      sendSystemNotification("⚠️ ЗАДЕРЖКА РЕЙСА", msg);

      return prevFlights.map(f => {
        if (f.id === flightToDelay.id) {
          return {
            ...f,
            status: FlightStatus.DELAYED,
            estimatedTime: newTime
          };
        }
        return f;
      });
    });
  }, [notificationPermission]);

  // Initial AI Summary
  useEffect(() => {
    const fetchSummary = async () => {
        const summary = await analyzeDelays(flights);
        setAirportSummary(summary);
    }
    fetchSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount

  const getStatusStyle = (status: FlightStatus) => {
    switch (status) {
      case FlightStatus.SCHEDULED: return 'bg-slate-700 text-slate-300 border-slate-600';
      case FlightStatus.APPROACHING: return 'bg-blue-500/20 text-blue-300 border-blue-500/50 animate-pulse';
      case FlightStatus.DELAYED: return 'bg-amber-500/20 text-amber-400 border-amber-500/50';
      case FlightStatus.LANDED: return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50';
      case FlightStatus.CANCELLED: return 'bg-red-500/20 text-red-400 border-red-500/50';
      default: return 'bg-slate-700';
    }
  };

  const formatDate = (date: Date) => {
      return date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
  }

  const filteredFlights = flights
    .filter(f => 
      f.flightNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.origin.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.airline.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => a.estimatedTime.getTime() - b.estimatedTime.getTime());

  return (
    <div className="min-h-screen bg-[#0f172a] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-[#0f172a] to-black text-slate-200 font-sans selection:bg-blue-500/30 pb-20 lg:pb-8">
      <Header 
        showInstall={!!deferredPrompt} 
        onInstall={handleInstallClick}
        onShowHelp={() => setShowInstallHelp(true)}
      />

      {/* Mobile Install / Notification Prompt */}
      {notificationPermission === 'default' && (
        <div className="bg-blue-600 text-white px-4 py-3 text-center text-sm font-medium flex flex-col sm:flex-row justify-center items-center gap-2 cursor-pointer" onClick={requestNotificationAccess}>
             <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 animate-bounce" />
                <span>Включите уведомления о задержках</span>
             </div>
             <button className="bg-white text-blue-600 px-3 py-1 rounded-full text-xs uppercase tracking-wide font-bold">Включить</button>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 lg:py-8">
        
        {/* Top Stats Bar - Responsive Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <div className="bg-slate-800/50 backdrop-blur border border-slate-700 p-3 lg:p-4 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between">
            <div>
              <p className="text-slate-400 text-[10px] lg:text-xs uppercase font-bold">Местное время</p>
              <p className="text-lg lg:text-2xl font-mono font-semibold text-white">
                {currentTime.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <Clock className="text-blue-500 w-5 h-5 lg:w-8 lg:h-8 opacity-80 mt-2 lg:mt-0 self-end lg:self-auto" />
          </div>

          <div className="bg-slate-800/50 backdrop-blur border border-slate-700 p-3 lg:p-4 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between">
             <div>
              <p className="text-slate-400 text-[10px] lg:text-xs uppercase font-bold">Ожидается</p>
              <p className="text-lg lg:text-2xl font-semibold text-white">
                {flights.filter(f => f.status !== FlightStatus.LANDED && f.status !== FlightStatus.CANCELLED).length}
              </p>
            </div>
            <CalendarDays className="text-emerald-500 w-5 h-5 lg:w-8 lg:h-8 opacity-80 mt-2 lg:mt-0 self-end lg:self-auto" />
          </div>

          <div className="bg-slate-800/50 backdrop-blur border border-slate-700 p-3 lg:p-4 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between">
             <div>
              <p className="text-slate-400 text-[10px] lg:text-xs uppercase font-bold">Задержки</p>
              <p className="text-lg lg:text-2xl font-semibold text-amber-400">
                {flights.filter(f => f.status === FlightStatus.DELAYED).length}
              </p>
            </div>
            <AlertCircle className="text-amber-500 w-5 h-5 lg:w-8 lg:h-8 opacity-80 mt-2 lg:mt-0 self-end lg:self-auto" />
          </div>

          <button 
            onClick={simulateDelay}
            className="bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 transition-all border border-indigo-500 p-3 lg:p-4 rounded-xl flex flex-col lg:flex-row items-center justify-center gap-2 text-white font-medium shadow-lg shadow-indigo-500/20 group"
          >
            <RefreshCw className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
            <span className="text-sm lg:text-base text-center">Симуляция<br className="lg:hidden"/> сбоя</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Main Flight Board */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <span className="w-2 h-8 bg-blue-500 rounded-full block"></span>
                Табло прилета (Сегодня и Завтра)
              </h2>
              <div className="relative w-full sm:w-auto">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Поиск рейса..." 
                  className="bg-slate-800 border border-slate-700 text-sm rounded-full py-2 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500 w-full sm:w-64 placeholder:text-slate-500"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div className="bg-slate-800/80 backdrop-blur-md rounded-2xl border border-slate-700 overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-900/50 text-slate-400 text-xs uppercase border-b border-slate-700">
                      <th className="p-3 lg:p-4 font-medium tracking-wider">Время / Дата</th>
                      <th className="p-3 lg:p-4 font-medium tracking-wider">Рейс</th>
                      <th className="p-3 lg:p-4 font-medium tracking-wider">Откуда</th>
                      <th className="p-3 lg:p-4 font-medium tracking-wider hidden sm:table-cell">А/К</th>
                      <th className="p-3 lg:p-4 font-medium tracking-wider text-center hidden md:table-cell">Статус</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/50">
                    {filteredFlights.map((flight) => (
                      <tr 
                        key={flight.id} 
                        className="hover:bg-slate-700/30 transition-colors group cursor-pointer"
                        onClick={() => setSelectedFlight(flight)}
                      >
                        <td className="p-3 lg:p-4 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className={`font-mono text-base lg:text-lg font-medium ${flight.status === FlightStatus.DELAYED ? 'text-amber-400 line-through decoration-slate-500/50 opacity-60' : 'text-white'}`}>
                              {flight.scheduledTime.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {flight.status === FlightStatus.DELAYED && (
                                <span className="font-mono text-base lg:text-lg font-bold text-amber-400 animate-pulse">
                                  {flight.estimatedTime.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                            )}
                            <span className="text-[10px] text-slate-500 font-medium mt-0.5">
                                {formatDate(flight.estimatedTime)}
                            </span>
                          </div>
                        </td>
                        <td className="p-3 lg:p-4 font-bold text-white whitespace-nowrap">
                            {flight.flightNumber}
                            <div className="md:hidden mt-1">
                                <span className={`px-2 py-0.5 rounded text-[10px] border ${getStatusStyle(flight.status)}`}>
                                    {flight.status}
                                </span>
                            </div>
                        </td>
                        <td className="p-3 lg:p-4 text-slate-300 text-sm lg:text-base">{flight.origin.split('(')[0]} <span className="text-slate-500 text-xs hidden sm:inline">({flight.origin.split('(')[1]}</span></td>
                        <td className="p-3 lg:p-4 text-slate-400 hidden sm:table-cell text-sm">{flight.airline}</td>
                        <td className="p-3 lg:p-4 text-center hidden md:table-cell">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold border inline-block w-32 ${getStatusStyle(flight.status)}`}>
                            {flight.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            
            {/* AI Airport Summary */}
            {airportSummary && (
                <div className="bg-slate-800/40 border border-slate-700 rounded-xl p-4 flex items-start gap-3 mt-4">
                    <div className="bg-blue-500/20 p-2 rounded-lg shrink-0">
                        <RefreshCw className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-slate-300 mb-1">Сводка от диспетчера (AI)</h3>
                        <p className="text-sm text-slate-400 leading-relaxed">{airportSummary}</p>
                    </div>
                </div>
            )}
          </div>

          {/* Sidebar (Hidden on mobile, shown as bottom sheet if needed, but keeping simple for now) */}
          <div className="hidden lg:block lg:col-span-1">
            <div className="sticky top-24 h-[calc(100vh-8rem)]">
              <NotificationList 
                notifications={notifications} 
                clearNotifications={() => setNotifications([])} 
              />
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Notifications Summary (Fixed Bottom) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-800 p-4 flex justify-between items-center z-40 pb-6 safe-area-pb">
         <div className="flex items-center gap-3">
            <div className="relative">
                <BellRing className="text-slate-400 w-6 h-6" />
                {notifications.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full">
                        {notifications.length}
                    </span>
                )}
            </div>
            <div className="text-sm">
                <p className="text-white font-medium">Оповещения</p>
                <p className="text-slate-500 text-xs">{notifications.length > 0 ? `${notifications.length} новых` : 'Нет новых'}</p>
            </div>
         </div>
         {notifications.length > 0 && (
             <button onClick={() => setNotifications([])} className="text-xs text-blue-400 uppercase font-bold">
                 Очистить
             </button>
         )}
      </div>

      {/* Modal */}
      {selectedFlight && (
        <FlightCard 
          flight={selectedFlight} 
          onClose={() => setSelectedFlight(null)} 
        />
      )}

      {/* Install Help Modal */}
      {showInstallHelp && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowInstallHelp(false)} />
          <div className="relative bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-slate-900/50 p-5 border-b border-slate-700 flex justify-between items-center">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-blue-400" />
                Установка приложения
              </h3>
              <button onClick={() => setShowInstallHelp(false)} className="text-slate-400 hover:text-white">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 space-y-6">
              {/* Android Instructions */}
              <div>
                <h4 className="text-emerald-400 font-semibold mb-2 flex items-center gap-2">
                  Android (Chrome)
                </h4>
                <ol className="list-decimal list-inside space-y-2 text-slate-300 text-sm">
                  <li>Нажмите кнопку <strong className="text-white">"Установить"</strong> в шапке сайта (если есть).</li>
                  <li>Или нажмите на меню <MoreVertical className="w-4 h-4 inline align-text-bottom text-slate-400" /> (три точки).</li>
                  <li>Выберите <strong className="text-white">"Установить приложение"</strong>.</li>
                </ol>
              </div>

              <div className="w-full h-px bg-slate-700/50"></div>

              {/* iOS Instructions */}
              <div>
                <h4 className="text-blue-400 font-semibold mb-2 flex items-center gap-2">
                  iPhone / iPad (Safari)
                </h4>
                <ol className="list-decimal list-inside space-y-2 text-slate-300 text-sm">
                  <li>Нажмите кнопку <strong className="text-white">"Поделиться"</strong> <Share className="w-4 h-4 inline align-text-bottom text-slate-400" /> внизу экрана.</li>
                  <li>Прокрутите список и выберите <strong className="text-white">"На экран «Домой»"</strong>.</li>
                  <li>Нажмите "Добавить".</li>
                </ol>
              </div>
              
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
                 <p className="text-xs text-blue-200 text-center">
                    Приложение будет работать быстрее и присылать уведомления даже в закрытом виде.
                 </p>
              </div>
            </div>
            <div className="bg-slate-900/50 p-4 flex justify-end">
              <button 
                onClick={() => setShowInstallHelp(false)}
                className="bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                Понятно
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}