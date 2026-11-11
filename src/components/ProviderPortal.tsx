import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Play, UserCheck, Briefcase, DollarSign, Clock, MapPin, CheckSquare, Shield, Smile } from 'lucide-react';
import { doc, updateDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

interface ProviderPortalProps {
  user: any;
  reservations: any[];
}

const ProviderPortal: React.FC<ProviderPortalProps> = ({ user, reservations }) => {
  const [activeSubTab, setActiveSubTab] = useState<'available' | 'my-tasks' | 'earnings'>('available');
  const [isOnline, setIsOnline] = useState(true);

  // Filter reservations for providers
  // Available jobs are either pending staff or confirmed but not completed
  const availableJobs = reservations.filter(r => r.status !== 'cancelled' && r.status !== 'completed');
  
  // My tasks: tasks where this provider is assigned (simulated or matching current email)
  const myTasks = reservations.filter(r => 
    r.assignedStaff === (user?.displayName || user?.email || 'Demo Provider') && r.status !== 'completed' && r.status !== 'cancelled'
  );

  const completedTasks = reservations.filter(r => 
    r.assignedStaff === (user?.displayName || user?.email || 'Demo Provider') && r.status === 'completed'
  );

  // Calculate earnings (mock 10% staff share of reservations amount)
  const totalEarnings = completedTasks.reduce((sum, r) => sum + (r.amount * 0.1 || 15), 0);

  const handleUpdateStatus = async (resId: string, nextStatus: string, assignSelf = false) => {
    try {
      const updateData: any = { status: nextStatus };
      if (assignSelf && user) {
        updateData.assignedStaff = user.displayName || user.email || 'Demo Provider';
      }
      await updateDoc(doc(db, "reservations", resId), updateData);
      alert(`Job status updated to ${nextStatus}!`);
    } catch (err) {
      console.error("Failed to update reservation status:", err);
      alert("Error updating status.");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full flex flex-col gap-8"
    >
      {/* Top Banner / Welcome */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-surface border border-border p-8 rounded-[32px] shadow-sm">
        <div>
          <span className="bg-accent/10 text-accent text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full">
            TERA OPERATIONS
          </span>
          <h2 className="text-3xl font-extrabold mt-2 mb-1">Provider Service Portal</h2>
          <p className="text-muted text-sm">Accept on-demand jobs, dispatch staff, and manage service execution across Phuket.</p>
        </div>

        <div className="flex items-center gap-3 bg-bg border border-border px-4 py-2.5 rounded-2xl">
          <span className="text-xs font-bold text-ink">Status:</span>
          <button 
            onClick={() => setIsOnline(!isOnline)}
            className={`flex items-center gap-2 text-xs font-extrabold px-3 py-1.5 rounded-xl transition-all ${
              isOnline ? 'bg-success/20 text-success' : 'bg-rose-500/15 text-rose-500'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-success animate-pulse' : 'bg-rose-500'}`} />
            {isOnline ? 'Online & Dispatching' : 'Offline'}
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="bg-surface border border-border p-6 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
            <Briefcase size={22} />
          </div>
          <div>
            <p className="text-muted text-[10px] font-bold uppercase tracking-wider">Available Jobs</p>
            <p className="text-2xl font-black text-ink">{availableJobs.length}</p>
          </div>
        </div>

        <div className="bg-surface border border-border p-6 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
            <CheckSquare size={22} />
          </div>
          <div>
            <p className="text-muted text-[10px] font-bold uppercase tracking-wider">My Active Tasks</p>
            <p className="text-2xl font-black text-ink">{myTasks.length}</p>
          </div>
        </div>

        <div className="bg-surface border border-border p-6 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-success/10 text-success flex items-center justify-center">
            <DollarSign size={22} />
          </div>
          <div>
            <p className="text-muted text-[10px] font-bold uppercase tracking-wider">Est. Payout Share (10%)</p>
            <p className="text-2xl font-black text-ink">${totalEarnings.toFixed(2)}</p>
          </div>
        </div>
      </div>

      {/* Navigation sub-tabs */}
      <div className="flex border-b border-border gap-6">
        <button 
          onClick={() => setActiveSubTab('available')} 
          className={`pb-4 text-sm font-bold transition-all relative ${
            activeSubTab === 'available' ? 'text-accent border-b-2 border-accent font-black' : 'text-muted'
          }`}
        >
          Dispatch Board ({availableJobs.length})
        </button>
        <button 
          onClick={() => setActiveSubTab('my-tasks')} 
          className={`pb-4 text-sm font-bold transition-all relative ${
            activeSubTab === 'my-tasks' ? 'text-accent border-b-2 border-accent font-black' : 'text-muted'
          }`}
        >
          My Assignments ({myTasks.length})
        </button>
        <button 
          onClick={() => setActiveSubTab('earnings')} 
          className={`pb-4 text-sm font-bold transition-all relative ${
            activeSubTab === 'earnings' ? 'text-accent border-b-2 border-accent font-black' : 'text-muted'
          }`}
        >
          Ecosystem Payout History
        </button>
      </div>

      {/* Tab Contents */}
      <div className="space-y-6">
        {activeSubTab === 'available' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-extrabold text-lg text-ink">Ecosystem Booking & Staffing Feed</h3>
              <span className="text-xs text-muted">Updates in real-time</span>
            </div>

            {availableJobs.length === 0 ? (
              <div className="bg-surface border border-border p-12 text-center rounded-2xl italic text-muted">
                No active bookings currently need dispatching. Create some bookings as a Customer to see them here!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {availableJobs.map((job) => {
                  const isAssigned = !!job.assignedStaff;
                  const isMyJob = job.assignedStaff === (user?.displayName || user?.email || 'Demo Provider');
                  
                  return (
                    <div 
                      key={job.id} 
                      className={`p-6 bg-surface border rounded-3xl flex flex-col justify-between gap-4 transition-all hover:shadow-md ${
                        isMyJob ? 'border-accent' : 'border-border'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="bg-bg text-ink border border-border text-[10px] px-2.5 py-1 rounded-md font-bold inline-block mb-2">
                            {job.serviceName || 'Ecosystem Stay'}
                          </span>
                          <h4 className="font-bold text-lg text-ink">
                            {job.serviceName ? `Luxury ${job.serviceName} booking` : 'Styish Villa Accommodation'}
                          </h4>
                          <p className="text-xs text-muted mt-1 break-all">Client: {job.guestEmail || job.uid}</p>
                        </div>

                        <span className={`text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ${
                          job.status === 'confirmed' ? 'bg-success/15 text-success' :
                          job.status === 'pending' ? 'bg-amber-500/15 text-amber-500' :
                          job.status === 'in-progress' ? 'bg-blue-500/15 text-blue-500' : 'bg-muted/15 text-muted'
                        }`}>
                          {job.status}
                        </span>
                      </div>

                      <div className="flex flex-col gap-2 text-xs text-muted border-t border-b border-border py-4 my-2">
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="text-muted" />
                          <span>Start: {job.startDate || 'flexible'}</span>
                        </div>
                        {job.endDate && (
                          <div className="flex items-center gap-2">
                            <Clock size={14} className="text-muted" />
                            <span>End: {job.endDate}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <MapPin size={14} className="text-muted" />
                          <span>Location: Phuket Luxury Villa Grounds</span>
                        </div>
                        {job.assignedStaff && (
                          <div className="flex items-center gap-2 mt-2 bg-bg/50 p-2 rounded-lg">
                            <UserCheck size={14} className="text-accent" />
                            <span className="font-bold text-accent">Staff Assigned: {job.assignedStaff}</span>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2">
                        {!isAssigned ? (
                          <button 
                            onClick={() => handleUpdateStatus(job.id, 'confirmed', true)}
                            className="flex-1 bg-accent hover:opacity-90 text-white text-xs font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all"
                          >
                            <UserCheck size={14} /> Accept & Self-Assign
                          </button>
                        ) : isMyJob ? (
                          <>
                            {job.status !== 'in-progress' ? (
                              <button 
                                onClick={() => handleUpdateStatus(job.id, 'in-progress')}
                                className="flex-1 bg-blue-500 hover:bg-blue-600 text-white text-xs font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all"
                              >
                                <Play size={14} /> Start Service
                              </button>
                            ) : (
                              <button 
                                onClick={() => handleUpdateStatus(job.id, 'completed')}
                                className="flex-1 bg-success hover:opacity-90 text-white text-xs font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all"
                              >
                                <CheckCircle2 size={14} /> Complete Job
                              </button>
                            )}
                          </>
                        ) : (
                          <div className="text-xs text-center text-muted w-full italic">
                            Already assigned to another provider
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeSubTab === 'my-tasks' && (
          <div className="space-y-4">
            <h3 className="font-extrabold text-lg text-ink">My Dispatched Tasks ({myTasks.length})</h3>

            {myTasks.length === 0 ? (
              <div className="bg-surface border border-border p-12 text-center rounded-2xl italic text-muted">
                You have no active tasks assigned to you. Go to the "Dispatch Board" to claim a service job.
              </div>
            ) : (
              <div className="space-y-4">
                {myTasks.map((job) => (
                  <div key={job.id} className="p-6 bg-surface border border-border rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="bg-accent/10 text-accent text-[9px] font-bold px-2.5 py-0.5 rounded-full">
                          {job.serviceName || 'Stay'}
                        </span>
                        <span className="text-xs font-mono text-muted">ID: {job.id.substring(0, 8)}</span>
                      </div>
                      <h4 className="font-black text-ink">{job.serviceName || 'Ecosystem Accommodation'} Service</h4>
                      <p className="text-xs text-muted">Client: {job.guestEmail || 'Phuket Resident'}</p>
                      <p className="text-xs text-muted">Dates: {job.startDate} to {job.endDate || 'flexible'}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-md uppercase tracking-wider ${
                        job.status === 'in-progress' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {job.status}
                      </span>
                      
                      {job.status !== 'in-progress' ? (
                        <button 
                          onClick={() => handleUpdateStatus(job.id, 'in-progress')}
                          className="bg-blue-500 hover:bg-blue-600 text-white text-xs font-bold py-2.5 px-5 rounded-xl flex items-center gap-1.5 transition-all"
                        >
                          <Play size={14} /> Start Service
                        </button>
                      ) : (
                        <button 
                          onClick={() => handleUpdateStatus(job.id, 'completed')}
                          className="bg-success text-white text-xs font-bold py-2.5 px-5 rounded-xl flex items-center gap-1.5 transition-all"
                        >
                          <CheckCircle2 size={14} /> Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeSubTab === 'earnings' && (
          <div className="space-y-6">
            <h3 className="font-extrabold text-lg text-ink">Ecosystem Payout Split History</h3>
            
            <div className="bg-surface border border-border p-6 rounded-2xl flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
              <div className="space-y-1">
                <p className="text-xs text-muted font-bold uppercase tracking-wider">How TERA split payouts work</p>
                <p className="text-sm text-ink max-w-xl">
                  Each completed service is automatically split: <strong className="text-accent">70% to Owner</strong> (Partner), <strong className="text-accent">20% to Co-Host / Service Provider</strong> (Staff/Freelancer), and <strong className="text-accent">10% Platform fee</strong>.
                </p>
              </div>
              <div className="bg-bg border border-border px-6 py-4 rounded-xl flex items-center gap-2">
                <Shield size={18} className="text-success" />
                <span className="text-xs font-black text-ink">Certified Smart-Split Enabled</span>
              </div>
            </div>

            {completedTasks.length === 0 ? (
              <div className="bg-surface border border-border p-12 text-center rounded-2xl italic text-muted">
                You have not completed any jobs yet. Complete jobs in "My Assignments" to see payout history.
              </div>
            ) : (
              <div className="space-y-4">
                {completedTasks.map((job) => {
                  const share = (job.amount * 0.1 || 15);
                  return (
                    <div key={job.id} className="p-5 bg-surface border border-border rounded-2xl flex justify-between items-center">
                      <div>
                        <h4 className="font-bold text-ink">Completed {job.serviceName || 'Stay'} Job</h4>
                        <p className="text-xs text-muted">Job Value: ${job.amount} | Split: 10% Staff Fee</p>
                        <p className="text-[10px] text-muted">Completed: {job.endDate || 'Recent'}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-black text-success">+${share.toFixed(2)}</p>
                        <p className="text-[10px] text-muted uppercase font-bold tracking-widest">Released</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default ProviderPortal;
