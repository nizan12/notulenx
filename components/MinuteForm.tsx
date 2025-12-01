import React, { useState, useEffect } from 'react';
import { Minute, MinuteStatus, User, Unit, Participant, AttendanceStatus, UserRole, Attachment } from '../types';
import { getUsers, getUnits, createUser } from '../services/firestoreService';
import { 
  Save, X, Plus, Trash2, Users, UserPlus, ArrowLeft, 
  Paperclip, ExternalLink, FileText, Image as ImageIcon, 
  FileSpreadsheet, File, FileType, Search, Check, Building2
} from 'lucide-react';

interface MinuteFormProps {
  initialData?: Minute;
  onSubmit: (data: Partial<Minute>) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
  userUnitId?: string; // The unit ID of the current logged in Notulis
  readOnly?: boolean;
}

const MinuteForm: React.FC<MinuteFormProps> = ({ initialData, onSubmit, onCancel, isLoading, userUnitId, readOnly = false }) => {
  // Local state for form fields
  const [title, setTitle] = useState(initialData?.title || '');
  const [date, setDate] = useState(initialData?.date || new Date().toISOString().split('T')[0]);
  const [location, setLocation] = useState(initialData?.location || '');
  const [content, setContent] = useState(initialData?.content || '');
  const [conclusion, setConclusion] = useState(initialData?.conclusion || '');
  const [status, setStatus] = useState<MinuteStatus>(initialData?.status || MinuteStatus.DRAFT);
  const [unitId, setUnitId] = useState(initialData?.unitId || userUnitId || '');
  const [participants, setParticipants] = useState<Participant[]>(initialData?.participants || []);
  const [attachments, setAttachments] = useState<Attachment[]>(initialData?.attachments || []);
  
  // State for new attachment input
  const [newAttachment, setNewAttachment] = useState({ fileName: '', filePath: '' });

  // Mock data for selections
  const [users, setUsers] = useState<User[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);

  // State for creating new user on the fly
  const [isNewUserModalOpen, setIsNewUserModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', nik: '', email: '' });

  // State for Searching Participants
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [participantSearchTerm, setParticipantSearchTerm] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [fetchedUsers, fetchedUnits] = await Promise.all([
          getUsers(),
          getUnits()
        ]);
        
        setUsers(fetchedUsers);
        setUnits(fetchedUnits);
        
        // If not editing and user has a unit, ensure it is selected
        if (!initialData && userUnitId) {
            setUnitId(userUnitId);
        } else if(!unitId && fetchedUnits.length > 0) {
          setUnitId(fetchedUnits[0].id || '');
        }
      } catch (error) {
        console.error("Failed to fetch form data", error);
      }
    };

    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    await onSubmit({
      title,
      date,
      location,
      content,
      conclusion,
      status,
      unitId,
      participants,
      attachments
    });
  };

  const addAllFromUnit = () => {
    if (!unitId) return;
    
    // Find users in current unit
    const unitUsers = users.filter(u => u.unitId === unitId);
    
    // Filter out users already added
    const currentParticipantIds = new Set(participants.map(p => p.userId));
    
    const newParticipants = unitUsers
      .filter(u => !currentParticipantIds.has(u.id!))
      .map(u => ({
        userId: u.id!,
        name: u.name,
        attendance: AttendanceStatus.TIDAK_HADIR
      }));

    if (newParticipants.length === 0) {
      alert("Semua pengguna di unit ini sudah ditambahkan atau unit tidak memiliki pengguna.");
      return;
    }

    setParticipants([...participants, ...newParticipants]);
  };

  const handleCreateNewUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.name || !newUser.nik || !newUser.email) return;

    try {
      // 1. Create in Firestore
      const newId = await createUser({
        ...newUser,
        role: UserRole.PESERTA,
        unitId: unitId, // Assign to currently selected unit
        password: newUser.nik // Default password logic
      });

      // 2. Add to local users list
      const createdUser: User = {
        id: newId,
        ...newUser,
        role: UserRole.PESERTA,
        unitId: unitId,
        createdAt: new Date()
      };
      setUsers([...users, createdUser]);

      // 3. Add to participants list immediately
      setParticipants([...participants, {
        userId: newId,
        name: createdUser.name,
        attendance: AttendanceStatus.TIDAK_HADIR
      }]);

      // 4. Reset and close modal
      setNewUser({ name: '', nik: '', email: '' });
      setIsNewUserModalOpen(false);
    } catch (error) {
      console.error("Failed to create user", error);
      alert("Gagal membuat user baru.");
    }
  };

  // Logic to add a specific user from search
  const addSpecificUser = (user: User) => {
    // Check if already exists
    if (participants.some(p => p.userId === user.id)) {
      return; // Already added
    }

    setParticipants([...participants, {
      userId: user.id!,
      name: user.name,
      attendance: AttendanceStatus.TIDAK_HADIR
    }]);
  };

  const removeParticipant = (index: number) => {
    const newP = [...participants];
    newP.splice(index, 1);
    setParticipants(newP);
  };

  const updateParticipant = (index: number, field: keyof Participant, value: any) => {
    const newP = [...participants];
    newP[index] = { ...newP[index], [field]: value };
    setParticipants(newP);
  };

  const addAttachment = () => {
    if (!newAttachment.fileName || !newAttachment.filePath) return;
    setAttachments([...attachments, {
      ...newAttachment,
      uploadedAt: new Date().toISOString()
    }]);
    setNewAttachment({ fileName: '', filePath: '' });
  };

  const removeAttachment = (index: number) => {
    const newA = [...attachments];
    newA.splice(index, 1);
    setAttachments(newA);
  };

  // --- Helper Functions ---
  
  const getFileExtension = (path: string) => {
    return path.split('.').pop()?.toLowerCase() || '';
  };

  const isImage = (path: string) => {
    const ext = getFileExtension(path);
    return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(ext);
  };

  const getFileIcon = (path: string) => {
    const ext = getFileExtension(path);
    
    if (['pdf'].includes(ext)) {
      return <FileText className="text-red-500" size={32} />;
    }
    if (['doc', 'docx'].includes(ext)) {
      return <FileText className="text-blue-500" size={32} />;
    }
    if (['xls', 'xlsx', 'csv'].includes(ext)) {
      return <FileSpreadsheet className="text-green-600" size={32} />;
    }
    if (['ppt', 'pptx'].includes(ext)) {
      return <FileType className="text-orange-500" size={32} />;
    }
    
    return <File className="text-slate-400" size={32} />;
  };

  const getUnitName = (uId?: string) => {
    if (!uId) return '-';
    return units.find(u => u.id === uId)?.name || 'Unknown Unit';
  };

  // Search Filter
  const filteredSearchUsers = users.filter(u => {
    const term = participantSearchTerm.toLowerCase();
    const unitName = getUnitName(u.unitId).toLowerCase();
    return (
      u.name.toLowerCase().includes(term) ||
      u.nik.includes(term) ||
      unitName.includes(term)
    );
  });

  return (
    <>
      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <h2 className="text-xl font-bold text-slate-900">
            {readOnly ? 'Detail Notulen' : (initialData ? 'Edit Notulen' : 'Buat Notulen Baru')}
          </h2>
          <button type="button" onClick={onCancel} className="text-slate-400 hover:text-slate-600">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 space-y-8">
          
          {/* Basic Info */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Judul Rapat</label>
              <input 
                disabled={readOnly}
                required
                type="text" 
                value={title} 
                onChange={e => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all disabled:bg-slate-100 disabled:text-slate-500"
                placeholder="Contoh: Rapat Koordinasi Mingguan"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Unit / Bagian</label>
              <select 
                disabled={readOnly}
                value={unitId}
                onChange={e => setUnitId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
              >
                {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Tanggal</label>
              <input 
                disabled={readOnly}
                required
                type="date" 
                value={date} 
                onChange={e => setDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Lokasi</label>
              <input 
                disabled={readOnly}
                required
                type="text" 
                value={location} 
                onChange={e => setLocation(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                placeholder="Contoh: Ruang Meeting Lt. 2 / Google Meet"
              />
            </div>
          </section>

          {/* Content */}
          <section className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Isi Notulen</label>
              <textarea 
                disabled={readOnly}
                rows={8}
                value={content} 
                onChange={e => setContent(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono text-sm disabled:bg-slate-100 disabled:text-slate-500"
                placeholder="Catat poin-poin pembahasan di sini..."
              />
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Kesimpulan</label>
              <textarea 
                disabled={readOnly}
                rows={4}
                value={conclusion} 
                onChange={e => setConclusion(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                placeholder="Ringkasan dan tindak lanjut..."
              />
            </div>
          </section>

          {/* Attachments Section */}
          <section className="space-y-4">
            <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
              <Paperclip size={16} /> Lampiran
            </label>
            
            {!readOnly && (
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 flex flex-col md:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <label className="block text-xs font-medium text-slate-500 mb-1">Nama File</label>
                  <input 
                    type="text" 
                    placeholder="Contoh: Dokumentasi.jpg atau Laporan.pdf"
                    value={newAttachment.fileName}
                    onChange={(e) => setNewAttachment({...newAttachment, fileName: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg text-sm outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="flex-[2] w-full">
                  <label className="block text-xs font-medium text-slate-500 mb-1">Link URL (Direct Link / Gdrive)</label>
                  <input 
                    type="url" 
                    placeholder="https://example.com/image.jpg"
                    value={newAttachment.filePath}
                    onChange={(e) => setNewAttachment({...newAttachment, filePath: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg text-sm outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <button 
                  type="button"
                  onClick={addAttachment}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
                >
                  + Tambah
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {attachments.map((att, idx) => (
                <div key={idx} className="relative group bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-md transition-all">
                  
                  {isImage(att.filePath) ? (
                    <div className="aspect-video w-full bg-slate-100 relative overflow-hidden group-hover:opacity-90 transition-opacity">
                       <img 
                          src={att.filePath} 
                          alt={att.fileName} 
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://via.placeholder.com/300?text=Error+Loading+Image';
                          }}
                       />
                       <div className="absolute top-2 right-2 bg-black/60 text-white p-1 rounded">
                         <ImageIcon size={14} />
                       </div>
                    </div>
                  ) : (
                    <div className="aspect-video w-full bg-slate-50 flex items-center justify-center">
                       {getFileIcon(att.filePath)}
                    </div>
                  )}

                  <div className="p-3">
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0 mr-2">
                        <h4 className="text-sm font-medium text-slate-900 truncate" title={att.fileName}>{att.fileName}</h4>
                        <a 
                          href={att.filePath} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="text-xs text-blue-600 hover:underline flex items-center mt-1"
                        >
                          Buka Link <ExternalLink size={10} className="ml-1" />
                        </a>
                      </div>
                      
                      {!readOnly && (
                        <button 
                          type="button"
                          onClick={() => removeAttachment(idx)}
                          className="text-slate-400 hover:text-red-500 p-1.5 rounded-full hover:bg-red-50 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {attachments.length === 0 && (
              <div className="p-8 border-2 border-dashed border-slate-200 rounded-lg text-center">
                <Paperclip className="mx-auto text-slate-300 mb-2" size={24} />
                <p className="text-sm text-slate-500 italic">Tidak ada lampiran.</p>
              </div>
            )}
          </section>

          {/* Participants Table */}
          <section className="space-y-4 pt-4 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <label className="text-sm font-medium text-slate-700">Daftar Peserta</label>
              {!readOnly && (
                <div className="flex flex-wrap gap-2">
                  <button 
                    type="button" 
                    onClick={addAllFromUnit}
                    className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg font-medium flex items-center transition-colors"
                    title="Tambahkan semua user dari unit terpilih"
                  >
                    <Building2 size={14} className="mr-1.5" /> Pilih Semua dari Unit
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setIsNewUserModalOpen(true)}
                    className="text-xs bg-green-50 hover:bg-green-100 text-green-700 px-3 py-1.5 rounded-lg font-medium flex items-center transition-colors"
                  >
                    <UserPlus size={14} className="mr-1.5" /> Daftar Peserta Baru
                  </button>
                  <button 
                    type="button" 
                    onClick={() => { setIsSearchModalOpen(true); setParticipantSearchTerm(''); }}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg font-medium flex items-center transition-colors shadow-sm"
                  >
                    <Search size={14} className="mr-1.5" /> Cari & Tambah Peserta
                  </button>
                </div>
              )}
            </div>
            
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Nama Peserta</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Status Kehadiran</th>
                    {!readOnly && <th className="px-4 py-3 w-10"></th>}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {participants.map((p, idx) => {
                     // Find rich user data if available
                     const userDetails = users.find(u => u.id === p.userId);
                     const unitName = getUnitName(userDetails?.unitId);

                     return (
                      <tr key={idx}>
                        <td className="px-4 py-2">
                           <div>
                             <span className="text-sm font-medium text-slate-900 block">{p.name}</span>
                             {userDetails && (
                               <span className="text-xs text-slate-500 block">
                                 {userDetails.nik} • {unitName}
                               </span>
                             )}
                           </div>
                        </td>
                        <td className="px-4 py-2">
                          {readOnly ? (
                            <span className={`text-sm font-medium ${p.attendance === AttendanceStatus.HADIR ? 'text-green-700' : 'text-slate-500'}`}>
                              {p.attendance === AttendanceStatus.HADIR ? 'Hadir' : 'Tidak Hadir'}
                            </span>
                          ) : (
                            <select 
                              value={p.attendance}
                              onChange={e => updateParticipant(idx, 'attendance', e.target.value)}
                              className={`w-full p-2 border border-slate-300 bg-white rounded text-sm focus:ring-1 focus:ring-blue-500
                                ${p.attendance === AttendanceStatus.HADIR ? 'text-green-700 font-medium' : 'text-slate-500'}
                              `}
                            >
                              <option value={AttendanceStatus.HADIR}>Hadir</option>
                              <option value={AttendanceStatus.TIDAK_HADIR}>Tidak Hadir</option>
                            </select>
                          )}
                        </td>
                        {!readOnly && (
                          <td className="px-4 py-2 text-center">
                            <button 
                              type="button" 
                              onClick={() => removeParticipant(idx)}
                              className="text-red-400 hover:text-red-600 p-1"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        )}
                      </tr>
                     );
                  })}
                  {participants.length === 0 && (
                    <tr>
                      <td colSpan={readOnly ? 2 : 3} className="px-4 py-8 text-center text-sm text-slate-400 italic">
                        Belum ada peserta yang ditambahkan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Status */}
          <section className="flex items-center space-x-4 pt-4 border-t border-slate-100">
             <label className="text-sm font-medium text-slate-700">Status Dokumen:</label>
             <div className="flex bg-slate-100 p-1 rounded-lg">
               <button
                 type="button"
                 disabled={readOnly}
                 onClick={() => setStatus(MinuteStatus.DRAFT)}
                 className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${status === MinuteStatus.DRAFT ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'} ${!readOnly && 'hover:text-slate-700'}`}
               >
                 Draft
               </button>
               <button
                 type="button"
                 disabled={readOnly}
                 onClick={() => setStatus(MinuteStatus.FINAL)}
                 className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${status === MinuteStatus.FINAL ? 'bg-green-500 text-white shadow-sm' : 'text-slate-500'} ${!readOnly && 'hover:text-slate-700'}`}
               >
                 Final
               </button>
             </div>
          </section>

        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end space-x-3">
          <button 
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-4 py-2 text-slate-700 font-medium hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-2"
          >
            {readOnly && <ArrowLeft size={18} />}
            <span>{readOnly ? 'Kembali' : 'Batal'}</span>
          </button>
          {!readOnly && (
            <button 
              type="submit"
              disabled={isLoading}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow-sm flex items-center space-x-2 transition-all disabled:opacity-70"
            >
              <Save size={18} />
              <span>{isLoading ? 'Menyimpan...' : 'Simpan Notulen'}</span>
            </button>
          )}
        </div>
      </form>

      {/* Modal Search Participants */}
      {isSearchModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full flex flex-col max-h-[80vh]">
            <div className="p-4 border-b border-slate-200 flex justify-between items-center">
               <h3 className="text-lg font-bold text-slate-900">Cari Peserta</h3>
               <button onClick={() => setIsSearchModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                 <X size={20} />
               </button>
            </div>
            
            <div className="p-4 bg-slate-50 border-b border-slate-200">
               <div className="relative">
                 <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                 <input 
                   autoFocus
                   type="text" 
                   placeholder="Cari berdasarkan Nama, NIK, atau Unit..."
                   value={participantSearchTerm}
                   onChange={e => setParticipantSearchTerm(e.target.value)}
                   className="w-full pl-10 pr-4 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                 />
               </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
               {filteredSearchUsers.length === 0 ? (
                 <div className="text-center py-8 text-slate-500">Tidak ditemukan peserta yang cocok.</div>
               ) : (
                 filteredSearchUsers.map(u => {
                   const isAdded = participants.some(p => p.userId === u.id);
                   const unitName = getUnitName(u.unitId);

                   return (
                     <div key={u.id} className="flex items-center justify-between p-3 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-200">
                        <div className="flex items-center gap-3">
                           <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 text-xs font-bold overflow-hidden">
                              {u.photo_user || u.photoBase64 ? <img src={u.photo_user || u.photoBase64} className="w-full h-full object-cover"/> : u.name.charAt(0)}
                           </div>
                           <div>
                             <div className="text-sm font-semibold text-slate-900">{u.name}</div>
                             <div className="text-xs text-slate-500 flex gap-2">
                               <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">{u.nik}</span>
                               <span className="flex items-center gap-1"><Building2 size={10}/> {unitName}</span>
                             </div>
                           </div>
                        </div>
                        
                        {isAdded ? (
                          <span className="flex items-center text-green-600 text-xs font-medium px-3 py-1.5 bg-green-50 rounded-full border border-green-100">
                            <Check size={12} className="mr-1" /> Ditambahkan
                          </span>
                        ) : (
                          <button 
                            onClick={() => addSpecificUser(u)}
                            className="flex items-center text-blue-600 text-xs font-medium px-3 py-1.5 bg-blue-50 hover:bg-blue-100 rounded-full border border-blue-100 transition-colors"
                          >
                            <Plus size={12} className="mr-1" /> Tambah
                          </button>
                        )}
                     </div>
                   );
                 })
               )}
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-between items-center text-xs text-slate-500">
               <span>Menampilkan {filteredSearchUsers.length} pengguna</span>
               <button onClick={() => setIsSearchModalOpen(false)} className="px-4 py-2 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 text-slate-700">
                 Selesai
               </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal New User */}
      {isNewUserModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900">Daftar Peserta Baru</h3>
              <button onClick={() => setIsNewUserModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateNewUser} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">NIK (Password)</label>
                <input 
                  required 
                  type="text" 
                  value={newUser.nik} 
                  onChange={e => setNewUser({...newUser, nik: e.target.value})} 
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                  placeholder="Nomor Induk Kependudukan"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input 
                  required 
                  type="text" 
                  value={newUser.name} 
                  onChange={e => setNewUser({...newUser, name: e.target.value})} 
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                  placeholder="Nama Peserta"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input 
                  required 
                  type="email" 
                  value={newUser.email} 
                  onChange={e => setNewUser({...newUser, email: e.target.value})} 
                  className="w-full px-3 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                  placeholder="email@example.com"
                />
              </div>
              <div className="pt-2">
                 <p className="text-xs text-slate-500 mb-4">
                   User akan ditambahkan ke Unit yang sedang dipilih di form notulen.
                 </p>
                 <button type="submit" className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2 rounded-lg transition-colors">
                   Simpan & Tambahkan
                 </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default MinuteForm;