import React, { useState, useEffect } from 'react';
import Layout from './components/Layout';
import MinuteList from './components/MinuteList';
import MinuteForm from './components/MinuteForm';
import UserManager from './components/UserManager';
import UnitManager from './components/UnitManager';
import Profile from './components/Profile';
import { getMinutes, createMinute, updateMinute, updateParticipantStatus, authenticateUser, getUser } from './services/firestoreService';
import { Minute, User, UserRole, AttendanceStatus } from './types';
import { Loader2, LogIn, UserCheck, AlertCircle, Eye, Download, CheckCircle, MapPin, Calendar, X } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Login Component
const LoginScreen: React.FC<{ onLogin: (user: User) => void }> = ({ onLogin }) => {
  const [identifier, setIdentifier] = useState(''); // Email or NIK
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const user = await authenticateUser(identifier, password);
      if (user) {
        onLogin(user);
      } else {
        setError('Login gagal. Periksa NIK/Email atau Password anda.');
      }
    } catch (err) {
      setError('Terjadi kesalahan saat login.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-600 rounded-xl flex items-center justify-center mx-auto mb-4">
            <UserCheck className="text-white" size={32} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">NotulenKu</h1>
          <p className="text-slate-500 mt-2">Masuk untuk mengakses sistem</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg flex items-center gap-2">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">NIK atau Email</label>
            <input 
              type="text" 
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="Masukkan NIK atau Email"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input 
              type="password" 
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="Masukkan Password"
            />
            <p className="text-xs text-slate-400 mt-1">*Default password untuk peserta baru adalah NIK</p>
          </div>

          <button 
            type="submit" 
            disabled={isLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-900/20 transition-all flex items-center justify-center gap-2 mt-4"
          >
            {isLoading ? <Loader2 className="animate-spin" size={20} /> : <LogIn size={20} />}
            <span>Sign In</span>
          </button>
        </form>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [viewState, setViewState] = useState<'list' | 'create' | 'edit'>('list');
  const [minutes, setMinutes] = useState<Minute[]>([]);
  const [selectedMinute, setSelectedMinute] = useState<Minute | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(false);
  
  // Modal State for Attendance
  const [attendanceModal, setAttendanceModal] = useState<{isOpen: boolean, minute: Minute | null}>({
    isOpen: false, 
    minute: null
  });
  const [isAttendanceSubmitting, setIsAttendanceSubmitting] = useState(false);

  useEffect(() => {
    if (currentUser) {
      fetchMinutes();
    }
  }, [currentUser, activeTab]);

  const fetchMinutes = async () => {
    setIsLoading(true);
    try {
      const data = await getMinutes(currentUser?.id, currentUser?.role, currentUser?.unitId);
      setMinutes(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshUserProfile = async () => {
    if (!currentUser?.id) return;
    const freshUser = await getUser(currentUser.id);
    if (freshUser) {
      setCurrentUser(freshUser);
    }
  };

  const handleCreateSubmit = async (data: Partial<Minute>) => {
    setIsLoading(true);
    try {
      await createMinute({ ...data, authorId: currentUser?.id });
      await fetchMinutes();
      setViewState('list');
    } catch (err) {
      console.error(err);
      alert('Failed to save minute');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditSubmit = async (data: Partial<Minute>) => {
    if (!selectedMinute?.id) return;
    setIsLoading(true);
    try {
      await updateMinute(selectedMinute.id, data);
      await fetchMinutes();
      setViewState('list');
      setSelectedMinute(undefined);
    } catch (err) {
      console.error(err);
      alert('Failed to update minute');
    } finally {
      setIsLoading(false);
    }
  };

  // 1. Open Modal Logic
  const openAttendanceConfirmation = (minute: Minute) => {
    if (currentUser?.role !== UserRole.PESERTA) return;
    
    // Validasi apakah user benar peserta di notulen ini
    const me = minute.participants.find(p => p.userId === currentUser?.id);
    if (!me) {
      alert("Maaf, Anda tidak terdaftar dalam daftar peserta rapat ini.");
      return;
    }

    setAttendanceModal({ isOpen: true, minute });
  };

  // 2. Confirm Logic (Executed inside Modal)
  const confirmAttendance = async () => {
    if (!attendanceModal.minute || !currentUser?.id) return;

    setIsAttendanceSubmitting(true);
    try {
      await updateParticipantStatus(attendanceModal.minute.id!, currentUser.id, AttendanceStatus.HADIR);
      await fetchMinutes(); // Refresh data
      setAttendanceModal({ isOpen: false, minute: null }); // Close modal
      // Optional: Success Toast could go here
    } catch (error) {
      console.error("Attendance update failed:", error);
      alert("Gagal menyimpan kehadiran. Silakan coba lagi.");
    } finally {
      setIsAttendanceSubmitting(false);
    }
  };

  const handleDownloadPDF = (minute: Minute, e?: React.MouseEvent) => {
    if (e) e.stopPropagation(); 
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("NOTULEN RAPAT", 105, 15, { align: "center" });
    
    doc.setFontSize(12);
    doc.text(`Judul: ${minute.title}`, 14, 30);
    doc.text(`Tanggal: ${minute.date}`, 14, 38);
    doc.text(`Lokasi: ${minute.location}`, 14, 46);
    doc.text(`Status: ${minute.status.toUpperCase()}`, 14, 54);

    doc.text("Isi Notulen:", 14, 65);
    const splitContent = doc.splitTextToSize(minute.content, 180);
    doc.text(splitContent, 14, 72);

    let finalY = 72 + (splitContent.length * 7);

    doc.text("Kesimpulan:", 14, finalY + 10);
    const splitConcl = doc.splitTextToSize(minute.conclusion, 180);
    doc.text(splitConcl, 14, finalY + 17);
    
    finalY = finalY + 17 + (splitConcl.length * 7);

    // Participants Table
    doc.text("Daftar Hadir:", 14, finalY + 10);
    
    const participantsData = minute.participants.map(p => [p.name, p.attendance]);
    
    autoTable(doc, {
      startY: finalY + 15,
      head: [['Nama Peserta', 'Status Kehadiran']],
      body: participantsData,
    });

    const tableFinalY = (doc as any).lastAutoTable.finalY;
    if (minute.attachments && minute.attachments.length > 0) {
      doc.text("Lampiran:", 14, tableFinalY + 10);
      minute.attachments.forEach((att, index) => {
        const text = `- ${att.fileName} (${att.filePath})`;
        doc.text(text, 20, tableFinalY + 17 + (index * 7));
      });
    }

    doc.save(`Notulen-${minute.title.replace(/\s+/g, '-')}.pdf`);
  };

  if (!currentUser) {
    return <LoginScreen onLogin={(user) => {
      setCurrentUser(user);
      setActiveTab('dashboard');
    }} />;
  }

  const renderDashboard = () => (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-slate-900">Dashboard {currentUser.role}</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="text-sm font-medium text-slate-500 uppercase">Total Rapat</h3>
          <p className="text-3xl font-bold text-slate-900 mt-2">{minutes.length}</p>
        </div>
        
        {currentUser.role !== UserRole.PESERTA && (
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="text-sm font-medium text-slate-500 uppercase">Draft Pending</h3>
            <p className="text-3xl font-bold text-amber-500 mt-2">
              {minutes.filter(m => m.status === 'draft').length}
            </p>
          </div>
        )}

        {currentUser.role === UserRole.PESERTA && (
           <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
           <h3 className="text-sm font-medium text-slate-500 uppercase">Kehadiran Saya</h3>
           <p className="text-3xl font-bold text-green-500 mt-2">
             {minutes.filter(m => m.participants.some(p => p.userId === currentUser.id && p.attendance === AttendanceStatus.HADIR)).length}
           </p>
         </div>
        )}
      </div>

      {currentUser.role === UserRole.PESERTA && (
        <div className="mt-8">
          <h3 className="text-lg font-bold mb-4">Rapat Terbaru Anda</h3>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <ul className="divide-y divide-slate-200">
              {minutes.slice(0, 5).map(m => {
                const me = m.participants.find(p => p.userId === currentUser.id);
                const isAttended = me?.attendance === AttendanceStatus.HADIR;
                return (
                  <li key={m.id} className="p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-slate-50 transition-colors">
                    <div className="flex-1">
                      <div className="font-medium text-slate-900 text-lg">{m.title}</div>
                      <div className="text-sm text-slate-500 flex gap-2 mt-1">
                        <span>{m.date}</span>
                        <span> - {m.location}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 w-full md:w-auto mt-2 md:mt-0">
                      <button 
                        onClick={() => { setSelectedMinute(m); setViewState('edit'); setActiveTab('minutes'); }}
                        className="flex-1 md:flex-none px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 flex items-center justify-center gap-2 transition-colors"
                      >
                        <Eye size={16} /> Lihat
                      </button>
                      
                      <button 
                         onClick={(e) => handleDownloadPDF(m, e)}
                         className="flex-1 md:flex-none px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 flex items-center justify-center gap-2 transition-colors"
                      >
                         <Download size={16} /> Download
                      </button>

                      {isAttended ? (
                        <div className="flex-1 md:flex-none px-4 py-2 bg-green-100 text-green-700 rounded-lg text-sm font-bold border border-green-200 flex items-center justify-center gap-2 cursor-default">
                          <CheckCircle size={16} /> Hadir
                        </div>
                      ) : (
                        <button 
                          onClick={() => openAttendanceConfirmation(m)}
                          className="flex-1 md:flex-none px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 shadow-sm transition-colors flex items-center justify-center gap-2"
                        >
                          Klik Hadir
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
              {minutes.length === 0 && <li className="p-8 text-center text-slate-500 italic">Tidak ada jadwal rapat yang diikuti.</li>}
            </ul>
          </div>
        </div>
      )}
    </div>
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return renderDashboard();
      case 'units':
        return currentUser.role === UserRole.ADMIN ? <UnitManager /> : null;
      case 'users':
        return currentUser.role === UserRole.ADMIN ? <UserManager roleFilter={undefined} /> : null;
      case 'peserta':
        return currentUser.role === UserRole.NOTULIS ? <UserManager roleFilter={UserRole.PESERTA} title="Kelola Data Peserta" /> : null;
      case 'profile':
        return <Profile user={currentUser} onUpdate={refreshUserProfile} />;
      case 'minutes':
        if (viewState === 'create') {
          return (
            <MinuteForm 
              isLoading={isLoading} 
              onSubmit={handleCreateSubmit} 
              onCancel={() => setViewState('list')} 
              userUnitId={currentUser.unitId}
            />
          );
        }
        if (viewState === 'edit' && selectedMinute) {
          if (currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.PESERTA) {
             return (
               <MinuteForm 
                  initialData={selectedMinute} 
                  readOnly={true} 
                  isLoading={false} 
                  onSubmit={async () => {}} 
                  onCancel={() => {
                    setSelectedMinute(undefined); 
                    setViewState('list');
                    if (currentUser.role === UserRole.PESERTA) setActiveTab('dashboard');
                  }} 
               />
             ); 
          }
          return (
             <MinuteForm 
               initialData={selectedMinute} 
               isLoading={isLoading} 
               onSubmit={handleEditSubmit} 
               onCancel={() => {setSelectedMinute(undefined); setViewState('list');}} 
               userUnitId={currentUser.unitId}
             />
          );
        }
        return (
          <>
            {isLoading ? (
               <div className="flex justify-center items-center h-64">
                <Loader2 className="animate-spin text-blue-600" size={32} />
              </div>
            ) : (
              <MinuteList 
                minutes={minutes} 
                userRole={currentUser.role}
                onView={(m) => { setSelectedMinute(m); setViewState('edit'); }}
                onCreate={() => { setSelectedMinute(undefined); setViewState('create'); }}
              />
            )}
          </>
        );
      default:
        return null;
    }
  };

  return (
    <Layout 
      activeTab={activeTab} 
      onTabChange={(tab) => {
        setActiveTab(tab);
        setViewState('list');
      }}
      currentUser={currentUser}
      onLogout={() => setCurrentUser(null)}
    >
      {renderContent()}

      {/* Attendance Confirmation Modal */}
      {attendanceModal.isOpen && attendanceModal.minute && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full overflow-hidden transform transition-all scale-100">
            <div className="bg-blue-600 p-4 flex justify-between items-center">
              <h3 className="text-white font-bold text-lg">Konfirmasi Kehadiran</h3>
              <button 
                onClick={() => setAttendanceModal({isOpen: false, minute: null})}
                className="text-blue-100 hover:text-white"
              >
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6">
              <p className="text-slate-600 mb-4">
                Apakah Anda yakin ingin menandai diri Anda sebagai <strong>Hadir</strong> pada rapat berikut?
              </p>
              
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2 mb-6">
                <div className="font-semibold text-slate-900">{attendanceModal.minute.title}</div>
                <div className="flex items-center text-sm text-slate-500">
                  <Calendar size={14} className="mr-2" /> {attendanceModal.minute.date}
                </div>
                <div className="flex items-center text-sm text-slate-500">
                  <MapPin size={14} className="mr-2" /> {attendanceModal.minute.location}
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setAttendanceModal({isOpen: false, minute: null})}
                  className="flex-1 py-2.5 px-4 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition-colors"
                  disabled={isAttendanceSubmitting}
                >
                  Batal
                </button>
                <button
                  onClick={confirmAttendance}
                  disabled={isAttendanceSubmitting}
                  className="flex-1 py-2.5 px-4 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow-md transition-colors flex justify-center items-center"
                >
                  {isAttendanceSubmitting ? <Loader2 className="animate-spin" size={20} /> : "Ya, Saya Hadir"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </Layout>
  );
};

export default App;