import { 
  collection, 
  addDoc, 
  getDocs, 
  doc, 
  updateDoc, 
  deleteDoc, 
  query, 
  orderBy, 
  where,
  serverTimestamp,
  Timestamp,
  getDoc,
  writeBatch
} from "firebase/firestore";
import { db } from "../firebase";
import { Minute, MinuteStatus, Unit, User, UserRole, AttendanceStatus } from "../types";

const MINUTES_COLLECTION = "minutes";
const USERS_COLLECTION = "users";
const UNITS_COLLECTION = "units";

// --- Auth ---

export const authenticateUser = async (identifier: string, password: string): Promise<User | null> => {
  try {
    const cleanId = identifier.trim();
    // 1. Try finding by email
    let q = query(collection(db, USERS_COLLECTION), where("email", "==", cleanId));
    let querySnapshot = await getDocs(q);

    // 2. If not found by email, try finding by NIK
    if (querySnapshot.empty) {
       q = query(collection(db, USERS_COLLECTION), where("nik", "==", cleanId));
       querySnapshot = await getDocs(q);
    }

    if (!querySnapshot.empty) {
      const userDoc = querySnapshot.docs[0];
      const userData = userDoc.data() as User;
      
      // Simple password check (In a real app, use Firebase Auth or bcrypt)
      // Comparison is case-sensitive
      if (userData.password === password) {
        return { id: userDoc.id, ...userData };
      }
    }
    return null;
  } catch (error) {
    console.error("Error authenticating:", error);
    return null;
  }
};

export const getUser = async (id: string): Promise<User | null> => {
  try {
    const docRef = doc(db, USERS_COLLECTION, id);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as User;
    } else {
      console.log("No such user!");
      return null;
    }
  } catch (error) {
    console.error("Error fetching user:", error);
    return null;
  }
};

// --- Units ---

export const getUnits = async (): Promise<Unit[]> => {
  try {
    const q = query(collection(db, UNITS_COLLECTION), orderBy("name", "asc"));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as Unit));
  } catch (error) {
    console.error("Error getting units: ", error);
    return [];
  }
};

export const createUnit = async (unitData: Partial<Unit>) => {
  await addDoc(collection(db, UNITS_COLLECTION), {
    ...unitData,
    createdAt: serverTimestamp()
  });
};

export const updateUnit = async (id: string, unitData: Partial<Unit>) => {
  await updateDoc(doc(db, UNITS_COLLECTION, id), unitData);
};

export const deleteUnit = async (id: string) => {
  await deleteDoc(doc(db, UNITS_COLLECTION, id));
};

// --- Users ---

export const getUsers = async (roleFilter?: UserRole): Promise<User[]> => {
  try {
    let q = query(collection(db, USERS_COLLECTION), orderBy("name", "asc"));
    if (roleFilter) {
      q = query(collection(db, USERS_COLLECTION), where("role", "==", roleFilter));
    }
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as User));
  } catch (error) {
    console.error("Error getting users: ", error);
    return [];
  }
};

export const createUser = async (userData: Partial<User>): Promise<string> => {
  // Enforce password = NIK logic if creating a user
  const dataToSave = {
    ...userData,
    password: userData.password || userData.nik, // Default password is NIK
    createdAt: serverTimestamp()
  };
  const docRef = await addDoc(collection(db, USERS_COLLECTION), dataToSave);
  return docRef.id;
};

export const updateUser = async (id: string, userData: Partial<User>) => {
  try {
    // 1. Update the User document itself
    await updateDoc(doc(db, USERS_COLLECTION, id), userData);

    // 2. If the name is changed, we need to cascade this update to all Minutes
    // where this user is a participant.
    if (userData.name) {
      const minutesRef = collection(db, MINUTES_COLLECTION);
      const q = query(minutesRef); // In a real large app, you'd want an array-contains query if possible, or perform this in a Cloud Function
      const querySnapshot = await getDocs(q);

      const batch = writeBatch(db);
      let batchCount = 0;

      querySnapshot.docs.forEach((docSnapshot) => {
        const minute = docSnapshot.data() as Minute;
        if (minute.participants && minute.participants.some(p => p.userId === id)) {
          
          const updatedParticipants = minute.participants.map(p => {
            if (p.userId === id) {
              return { ...p, name: userData.name! }; // Update name
            }
            return p;
          });

          batch.update(docSnapshot.ref, { participants: updatedParticipants });
          batchCount++;
        }
      });

      if (batchCount > 0) {
        await batch.commit();
        console.log(`Updated user name in ${batchCount} minute documents.`);
      }
    }
  } catch (error) {
    console.error("Error updating user and cascading changes:", error);
    throw error;
  }
};

export const deleteUser = async (id: string) => {
  await deleteDoc(doc(db, USERS_COLLECTION, id));
};

// --- Minutes ---

export const getMinutes = async (userId?: string, role?: UserRole, unitId?: string): Promise<Minute[]> => {
  try {
    let q = query(collection(db, MINUTES_COLLECTION), orderBy("createdAt", "desc"));
    
    const querySnapshot = await getDocs(q);
    let minutes = querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(),
      } as Minute;
    });

    // Filter: Peserta sees meetings they are part of
    if (role === UserRole.PESERTA && userId) {
      minutes = minutes.filter(m => m.participants && m.participants.some(p => p.userId === userId));
    }
    
    // Filter: Notulis sees meetings for their Unit
    if (role === UserRole.NOTULIS && unitId) {
      minutes = minutes.filter(m => m.unitId === unitId);
    }

    return minutes;
  } catch (error) {
    console.error("Error getting minutes: ", error);
    return [];
  }
};

export const createMinute = async (minuteData: Partial<Minute>) => {
  await addDoc(collection(db, MINUTES_COLLECTION), {
    ...minuteData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    status: minuteData.status || MinuteStatus.DRAFT,
    participants: minuteData.participants || [],
    attachments: minuteData.attachments || []
  });
};

export const updateMinute = async (id: string, minuteData: Partial<Minute>) => {
  const docRef = doc(db, MINUTES_COLLECTION, id);
  await updateDoc(docRef, {
    ...minuteData,
    updatedAt: serverTimestamp()
  });
};

export const deleteMinute = async (id: string) => {
  await deleteDoc(doc(db, MINUTES_COLLECTION, id));
};

export const updateParticipantStatus = async (minuteId: string, userId: string, status: AttendanceStatus) => {
  try {
    const minuteRef = doc(db, MINUTES_COLLECTION, minuteId);
    const minuteSnap = await getDoc(minuteRef);
    
    if (minuteSnap.exists()) {
      const minute = minuteSnap.data() as Minute;
      
      // Safety check if participants array exists
      if (!minute.participants) {
        console.error("Update failed: No participants array found in minute");
        return;
      }

      let found = false;
      const updatedParticipants = minute.participants.map(p => {
        // Ensure string comparison matches
        if (String(p.userId) === String(userId)) {
          found = true;
          return { ...p, attendance: status };
        }
        return p;
      });

      if (!found) {
        console.error(`Update failed: User ${userId} not found in participants list for minute ${minuteId}`);
        // Optionally throw error here to alert user
        return;
      }
      
      await updateDoc(minuteRef, { participants: updatedParticipants });
    }
  } catch (error) {
    console.error("Error updating participant status:", error);
    throw error;
  }
};