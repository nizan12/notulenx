import React, { useState, useRef } from 'react';
import { User } from '../types';
import { updateUser } from '../services/firestoreService';
import { Save, UserCircle, Camera, Loader2 } from 'lucide-react';

interface ProfileProps {
  user: User;
  onUpdate: () => void;
}

const Profile: React.FC<ProfileProps> = ({ user, onUpdate }) => {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone || '');
  // Prefer photo_user, fallback to photoBase64 if old data exists
  const [photoBase64, setPhotoBase64] = useState(user.photo_user || user.photoBase64 || '');
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      // Map back to photo_user as requested
      await updateUser(user.id!, { name, email, phone, photo_user: photoBase64 });
      alert("Profile updated successfully");
      onUpdate();
    } catch (error) {
      console.error(error);
      alert("Failed to update profile");
    } finally {
      setIsLoading(false);
    }
  };

  const resizeAndCompressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          
          // Resize logic: keep max dimension 800px to ensure base64 size is well below 1MB limit
          const MAX_SIZE = 800;
          if (width > height) {
            if (width > MAX_SIZE) {
              height *= MAX_SIZE / width;
              width = MAX_SIZE;
            }
          } else {
            if (height > MAX_SIZE) {
              width *= MAX_SIZE / height;
              height = MAX_SIZE;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          
          // Compress to JPEG 0.7 quality to reduce string size significantly
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          resolve(dataUrl);
        };
        img.onerror = (err) => reject(err);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (Increased to 3MB)
    if (file.size > 3 * 1024 * 1024) {
      alert("Ukuran file terlalu besar. Maksimal 3MB.");
      return;
    }

    setIsLoading(true);
    try {
      // Compress image before setting state
      const compressedBase64 = await resizeAndCompressImage(file);
      setPhotoBase64(compressedBase64);
    } catch (error) {
      console.error("Error processing image", error);
      alert("Gagal memproses gambar. Coba gunakan gambar lain.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-900 mb-6">Edit Profile</h2>
      
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-8 flex flex-col items-center border-b border-slate-200 bg-slate-50">
           
           {/* Profile Picture Upload Section */}
           <div className="relative group cursor-pointer" onClick={() => !isLoading && fileInputRef.current?.click()}>
             <div className="w-32 h-32 rounded-full border-4 border-white shadow-md overflow-hidden bg-white flex items-center justify-center relative">
               {isLoading ? (
                  <Loader2 className="animate-spin text-blue-500" size={32} />
               ) : photoBase64 ? (
                 <img src={photoBase64} alt="Profile" className="w-full h-full object-cover" />
               ) : (
                 <UserCircle size={80} className="text-slate-300" />
               )}
               
               {/* Overlay on Hover */}
               <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                 <Camera className="text-white" size={32} />
               </div>
             </div>
             <div className="absolute bottom-1 right-1 bg-blue-600 text-white p-2 rounded-full shadow-lg border-2 border-white">
                <Camera size={16} />
             </div>
           </div>
           
           <input 
             type="file" 
             ref={fileInputRef} 
             className="hidden" 
             accept="image/*"
             onChange={handleImageChange}
           />
           <p className="text-xs text-slate-500 mt-2">Klik gambar untuk mengubah (Max 3MB)</p>

           <h3 className="text-xl font-bold text-slate-900 mt-4">{user.name}</h3>
           <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-bold uppercase mt-2">
             {user.role}
           </span>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">NIK (Read Only)</label>
              <input type="text" value={user.nik} disabled className="w-full px-4 py-2 border bg-slate-100 rounded-lg text-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Role (Read Only)</label>
              <input type="text" value={user.role} disabled className="w-full px-4 py-2 border bg-slate-100 rounded-lg text-slate-500 capitalize" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap</label>
            <input 
              required
              type="text" 
              value={name} 
              onChange={e => setName(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input 
              required
              type="email" 
              value={email} 
              onChange={e => setEmail(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">No HP</label>
            <input 
              type="tel" 
              value={phone} 
              onChange={e => setPhone(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 bg-white text-slate-900 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
            />
          </div>

          <div className="pt-4">
            <button 
              type="submit"
              disabled={isLoading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg shadow-sm flex items-center justify-center gap-2 transition-all"
            >
              {isLoading ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
              {isLoading ? 'Saving...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Profile;