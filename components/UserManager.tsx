import React, { useState, useEffect } from 'react';
import { User, UserRole, Unit } from '../types';
import { getUsers, createUser, deleteUser, getUnits } from '../services/firestoreService';
import { Trash2, Plus, User as UserIcon } from 'lucide-react';

interface UserManagerProps {
  roleFilter?: UserRole; // If provided, only manages users of this role
  title?: string;
}

const UserManager: React.FC<UserManagerProps> = ({ roleFilter, title = "Kelola Pengguna" }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Form State
  const [nik, setNik] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>(roleFilter || UserRole.PESERTA);
  const [unitId, setUnitId] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    loadData();
  }, [roleFilter]);

  const loadData = async () => {
    const [usersData, unitsData] = await Promise.all([
      getUsers(roleFilter), 
      getUnits()
    ]);
    setUsers(usersData);
    setUnits(unitsData);
    if (unitsData.length > 0) setUnitId(unitsData[0].id!);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createUser({
      nik, name, email, role, unitId, phone
    });
    setIsModalOpen(false);
    resetForm();
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (confirm('Hapus pengguna ini?')) {
      await deleteUser(id);
      loadData();
    }
  };

  const resetForm = () => {
    setNik('');
    setName('');
    setEmail('');
    setRole(roleFilter || UserRole.PESERTA);
    setPhone('');
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-900">{title}</h2>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2"
        >
          <Plus size={18} /> Tambah {roleFilter === UserRole.PESERTA ? 'Peserta' : 'Pengguna'}
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Nama / NIK</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Role</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Unit</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Email/Phone</th>
              <th className="px-6 py-3 text-right"></th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            {users.map((user) => (
              <tr key={user.id}>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 mr-3 overflow-hidden border border-slate-200">
                      {user.photo_user || user.photoBase64 ? (
                        <img src={user.photo_user || user.photoBase64} alt={user.name} className="w-full h-full object-cover" />
                      ) : (
                        <UserIcon size={18} />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-medium text-slate-900">{user.name}</div>
                      <div className="text-xs text-slate-500">NIK: {user.nik}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                    ${user.role === UserRole.ADMIN ? 'bg-purple-100 text-purple-800' : 
                      user.role === UserRole.NOTULIS ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'}`}>
                    {user.role}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                  {units.find(u => u.id === user.unitId)?.name || '-'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                  <div>{user.email}</div>
                  <div className="text-xs">{user.phone}</div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button onClick={() => handleDelete(user.id!)} className="text-red-600 hover:text-red-900">
                    <Trash2 size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Tambah Pengguna Baru</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">NIK (Password default)</label>
                <input required type="text" value={nik} onChange={e => setNik(e.target.value)} className="w-full px-3 py-2 border bg-white text-slate-900 rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input required type="text" value={name} onChange={e => setName(e.target.value)} className="w-full px-3 py-2 border bg-white text-slate-900 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
                  <select 
                    value={role} 
                    onChange={e => setRole(e.target.value as UserRole)} 
                    className="w-full px-3 py-2 border rounded-lg bg-white text-slate-900"
                    disabled={!!roleFilter}
                  >
                    <option value={UserRole.ADMIN}>Admin</option>
                    <option value={UserRole.NOTULIS}>Notulis</option>
                    <option value={UserRole.PESERTA}>Peserta</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Unit</label>
                  <select value={unitId} onChange={e => setUnitId(e.target.value)} className="w-full px-3 py-2 border rounded-lg bg-white text-slate-900">
                    {units.map(u => <option key={u.id} value={u.id!}>{u.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-3 py-2 border bg-white text-slate-900 rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">No HP</label>
                <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className="w-full px-3 py-2 border bg-white text-slate-900 rounded-lg" />
              </div>
              
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">Batal</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManager;