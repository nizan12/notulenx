import React, { useState, useEffect } from 'react';
import { Unit } from '../types';
import { getUnits, createUnit, updateUnit, deleteUnit } from '../services/firestoreService';
import { Trash2, Edit2, Plus, Save, X } from 'lucide-react';

const UnitManager: React.FC = () => {
  const [units, setUnits] = useState<Unit[]>([]);
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [newUnitName, setNewUnitName] = useState('');
  const [editName, setEditName] = useState('');

  useEffect(() => {
    loadUnits();
  }, []);

  const loadUnits = async () => {
    const data = await getUnits();
    setUnits(data);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnitName.trim()) return;
    await createUnit({ name: newUnitName });
    setNewUnitName('');
    loadUnits();
  };

  const handleUpdate = async (id: string) => {
    if (!editName.trim()) return;
    await updateUnit(id, { name: editName });
    setIsEditing(null);
    loadUnits();
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this unit?')) {
      await deleteUnit(id);
      loadUnits();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-900">Kelola Unit</h2>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-200 bg-slate-50">
          <form onSubmit={handleAdd} className="flex gap-4">
            <input 
              type="text" 
              placeholder="Nama Unit Baru"
              value={newUnitName}
              onChange={(e) => setNewUnitName(e.target.value)}
              className="flex-1 px-4 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            />
            <button 
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2"
            >
              <Plus size={18} /> Tambah
            </button>
          </form>
        </div>

        <ul className="divide-y divide-slate-200">
          {units.map((unit) => (
            <li key={unit.id} className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
              {isEditing === unit.id ? (
                <div className="flex items-center gap-2 flex-1 mr-4">
                  <input 
                    type="text" 
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="flex-1 px-3 py-1.5 border border-slate-300 bg-white text-slate-900 rounded focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                  />
                  <button onClick={() => handleUpdate(unit.id!)} className="text-green-600 hover:text-green-700 p-1"><Save size={18} /></button>
                  <button onClick={() => setIsEditing(null)} className="text-slate-400 hover:text-slate-600 p-1"><X size={18} /></button>
                </div>
              ) : (
                <span className="font-medium text-slate-700">{unit.name}</span>
              )}
              
              <div className="flex items-center gap-2">
                {isEditing !== unit.id && (
                  <button 
                    onClick={() => {
                      setIsEditing(unit.id!);
                      setEditName(unit.name);
                    }}
                    className="text-blue-500 hover:text-blue-700 p-2 rounded-full hover:bg-blue-50"
                  >
                    <Edit2 size={16} />
                  </button>
                )}
                <button 
                  onClick={() => handleDelete(unit.id!)}
                  className="text-red-500 hover:text-red-700 p-2 rounded-full hover:bg-red-50"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
          {units.length === 0 && (
            <li className="p-8 text-center text-slate-500 italic">Belum ada data unit.</li>
          )}
        </ul>
      </div>
    </div>
  );
};

export default UnitManager;