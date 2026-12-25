import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { api } from '../api/client';

interface MapNode {
  id: string;
  title: string;
  kind: 'Scenario' | 'Mission';
  to: string;
  offsetClass: string;
  unlocked: boolean;
  completed: boolean;
}

export const DashboardPage: React.FC = () => {
  const { dashboard, missions, progression, fetchInitialData, fetchDashboard, toggleUnlockAll } =
    useAppStore();
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (missions.length === 0) {
      fetchInitialData();
    } else {
      fetchDashboard();
    }
  }, [fetchInitialData, fetchDashboard, missions.length]);

  const handleReset = async () => {
    setResetting(true);
    try {
      await api.resetProgress();
      await fetchInitialData();
    } finally {
      setResetting(false);
    }
  };

  const hasActivity =
    (dashboard?.totalSessions ?? 0) > 0 ||
    (dashboard?.activeMissionsCount ?? 0) > 0 ||
    (dashboard?.completedMissionsCount ?? 0) > 0;

  const isMissionDone = (id: string) =>
    missions.find((m) => m.id === id)?.status === 'completed';
  const hasSessionFor = (id: string) =>
    (dashboard?.recentSessions ?? []).some((s) => s.missionId === id);

  const l2 = progression?.level2Unlocked ?? false;
  const l3 = progression?.level3Unlocked ?? false;

  const units: Array<{
    unit: number;
    title: string;
    subtitle: string;
    colorClass: string;
    unlocked: boolean;
    nodes: MapNode[];
  }> = [
    {
      unit: 1,
      title: 'Level 1 · Discovery & Foundations',
      subtitle: 'Client: Meera Nair (Business Owner)',
      colorClass: 'bg-[#2E5E4E] border-[#23211E] text-[#FAF8F2]',
      unlocked: true,
      nodes: [
        {
          id: 'n1',
          title: 'Client Discovery Call',
          kind: 'Scenario',
          to: '/scenarios/scenario-discovery',
          offsetClass: 'self-center',
          unlocked: true,
          completed: false,
        },
        {
          id: 'n2',
          title: 'AI Knowledge Base Assistant',
          kind: 'Mission',
          to: '/missions/mission-knowledge-base-assistant/meeting',
          offsetClass: 'self-start sm:ml-14',
          unlocked: true,
          completed:
            isMissionDone('mission-knowledge-base-assistant') ||
            hasSessionFor('mission-knowledge-base-assistant'),
        },
        {
          id: 'n3',
          title: 'Live Product Demo',
          kind: 'Scenario',
          to: '/scenarios/scenario-product-demo',
          offsetClass: 'self-end sm:mr-14',
          unlocked: true,
          completed: false,
        },
      ],
    },
    {
      unit: 2,
      title: 'Level 2 · Stakeholder Pushback',
      subtitle: 'Clients: Ops Manager & Product Manager',
      colorClass: 'bg-[#9C5B2E] border-[#23211E] text-[#FAF8F2]',
      unlocked: l2,
      nodes: [
        {
          id: 'n4',
          title: 'Cost Escalation (₹2L → ₹6L)',
          kind: 'Scenario',
          to: '/scenarios/scenario-cost-escalation',
          offsetClass: 'self-center',
          unlocked: l2,
          completed: false,
        },
        {
          id: 'n5',
          title: 'AI Customer Support Agent',
          kind: 'Mission',
          to: '/missions/mission-customer-support-agent/meeting',
          offsetClass: 'self-start sm:ml-14',
          unlocked: l2,
          completed: isMissionDone('mission-customer-support-agent'),
        },
        {
          id: 'n6',
          title: 'Managing Scope Creep',
          kind: 'Scenario',
          to: '/scenarios/scenario-scope-creep',
          offsetClass: 'self-end sm:mr-14',
          unlocked: l2,
          completed: false,
        },
      ],
    },
    {
      unit: 3,
      title: 'Level 3 · CTO & Crisis Defense',
      subtitle: 'Client: Arjun Mehta (CTO)',
      colorClass: 'bg-[#215294] border-[#23211E] text-[#FAF8F2]',
      unlocked: l3,
      nodes: [
        {
          id: 'n7',
          title: 'Angry Client — Prod Failure',
          kind: 'Scenario',
          to: '/scenarios/scenario-angry-prod',
          offsetClass: 'self-center',
          unlocked: l3,
          completed: false,
        },
        {
          id: 'n8',
          title: 'AI Data Deletion Auditor',
          kind: 'Mission',
          to: '/missions/mission-data-deletion-auditor/meeting',
          offsetClass: 'self-start sm:ml-14',
          unlocked: l3,
          completed: isMissionDone('mission-data-deletion-auditor'),
        },
        {
          id: 'n9',
          title: 'Final Executive Handover',
          kind: 'Scenario',
          to: '/scenarios/scenario-final-presentation',
          offsetClass: 'self-end sm:mr-14',
          unlocked: l3,
          completed: false,
        },
      ],
    },
  ];

  // Find first unlocked, non-completed node to mark as "START"
  const activeNodeId =
    units.flatMap((u) => u.nodes).find((n) => n.unlocked && !n.completed)?.id ?? 'n1';

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Game-HUD Bar */}
      <div className="card-tactile p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-[#DFD4C1]">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xs bg-[#2E5E4E] border-2 border-[#23211E] text-[#FAF8F2] flex items-center justify-center shrink-0 shadow-[2px_3px_0_0_#23211E]">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2E5E4E]">
              {progression?.levelTitle ?? 'Level 1 · Discovery & Foundations'}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#23211E]">
              Your Solution Engineer Path
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => toggleUnlockAll(!(progression?.unlockAllMode ?? false))}
            className="btn-tactile-secondary"
          >
            {progression?.unlockAllMode ? (
              <>
                <Lock className="w-3.5 h-3.5" />
                Progressive Mode
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5" />
                Unlock All
              </>
            )}
          </button>
          {hasActivity && (
            <button onClick={handleReset} disabled={resetting} className="btn-tactile-secondary">
              <RotateCcw className="w-3.5 h-3.5" />
              {resetting ? 'Resetting...' : 'Reset'}
            </button>
          )}
          <Link to={progression?.nextAction.to ?? '/missions'} className="btn-tactile-primary">
            <Play className="w-3.5 h-3.5 fill-current" />
            {progression?.nextAction.label ?? 'Start Level 1'}
          </Link>
        </div>
      </div>

      {/* Main 2-Column Layout: Winding Level Map (7 cols) + Mastery HUD (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Winding Campaign Level Map */}
        <div className="lg:col-span-7 space-y-6">
          {units.map((u) => (
            <div key={u.unit} className="card-tactile overflow-hidden">
              {/* Unit Header Banner */}
              <div className={`px-5 py-4 border-b-2 flex items-center justify-between ${u.colorClass}`}>
                <div>
                  <div className="text-sm sm:text-base font-bold">{u.title}</div>
                  <div className="text-xs opacity-90">{u.subtitle}</div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-black/20 text-[11px] font-bold">
                  {u.unlocked ? 'UNLOCKED' : 'LOCKED'}
                </span>
              </div>

              {/* Curved Animated Winding Node Path */}
              <div
                className="p-5 sm:p-6 bg-[#FAF6EC] relative space-y-4"
                style={{
                  backgroundImage: 'radial-gradient(#D8D0C1 1px, transparent 1px)',
                  backgroundSize: '16px 16px',
                }}
              >
                {!u.unlocked && (
                  <div className="text-center font-mono text-xs font-semibold text-[#5C5346] bg-[#EDE4D3] border-2 border-dashed border-[#23211E]/40 rounded-sm px-4 py-2.5">
                    {u.unit === 2 ? progression?.level2Requirement : progression?.level3Requirement}
                  </div>
                )}

                <div className="relative w-full sm:h-[316px] flex flex-col items-center gap-4 sm:block">
                  {/* Smooth S-Curved Animated Trail Connecting Node Centers (Desktop) */}
                  <svg
                    viewBox="0 0 600 316"
                    preserveAspectRatio="none"
                    className="hidden sm:block absolute inset-0 w-full h-full pointer-events-none z-0"
                    aria-hidden="true"
                  >
                    <path
                      d="M 300 48 C 300 108, 168 98, 168 158 C 168 218, 432 208, 432 268"
                      fill="none"
                      stroke="#23211E"
                      strokeWidth="12"
                      strokeLinecap="round"
                      opacity={u.unlocked ? 0.25 : 0.14}
                    />
                    <path
                      d="M 300 48 C 300 108, 168 98, 168 158 C 168 218, 432 208, 432 268"
                      fill="none"
                      stroke="#DFD4C1"
                      strokeWidth="7"
                      strokeLinecap="round"
                    />
                    <motion.path
                      d="M 300 48 C 300 108, 168 98, 168 158 C 168 218, 432 208, 432 268"
                      fill="none"
                      stroke={u.unlocked ? '#2E5E4E' : '#8C7E6A'}
                      strokeWidth="2.5"
                      strokeDasharray="10 8"
                      strokeLinecap="round"
                      animate={{ strokeDashoffset: [36, 0] }}
                      transition={{
                        duration: u.unlocked ? 1.6 : 3.2,
                        repeat: Infinity,
                        ease: 'linear',
                      }}
                    />
                    <circle cx="300" cy="48" r="5" fill={u.unlocked ? '#2E5E4E' : '#8C7E6A'} />
                    <circle cx="168" cy="158" r="5" fill={u.unlocked ? '#2E5E4E' : '#8C7E6A'} />
                    <circle cx="432" cy="268" r="5" fill={u.unlocked ? '#2E5E4E' : '#8C7E6A'} />
                  </svg>

                  {u.nodes.map((node, idx) => {
                    const isActive = node.id === activeNodeId;
                    const posClasses = [
                      'sm:left-1/2 sm:-translate-x-1/2 sm:top-[14px]',
                      'sm:left-[28%] sm:-translate-x-1/2 sm:top-[122px]',
                      'sm:left-[72%] sm:-translate-x-1/2 sm:top-[230px]',
                    ][idx % 3];

                    return (
                      <div
                        key={node.id}
                        className={`relative sm:absolute ${posClasses} z-10 w-full max-w-[300px] sm:w-[290px]`}
                      >
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.28, delay: idx * 0.08 }}
                          whileHover={node.unlocked ? { y: -3, scale: 1.02 } : undefined}
                          whileTap={node.unlocked ? { scale: 0.98 } : undefined}
                          className="relative flex flex-col items-center w-full"
                        >
                          {isActive && (
                            <motion.div
                              animate={{ y: [0, -3, 0] }}
                              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                              className="absolute -top-6 px-2.5 py-0.5 rounded-sm bg-[#9C5B2E] border border-[#23211E] text-[#FAF8F2] font-mono text-[10px] font-bold uppercase tracking-wider shadow-[2px_2px_0_0_#23211E]"
                            >
                              Start Here
                            </motion.div>
                          )}

                          {node.unlocked ? (
                            <Link
                              to={node.to}
                              className={`group w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-sm border-2 border-[#23211E] transition-shadow ${
                                node.completed
                                  ? 'bg-[#ECF2EE] text-[#23211E] shadow-[3px_3px_0_0_#2E5E4E]'
                                  : isActive
                                  ? 'bg-white text-[#23211E] shadow-[4px_4px_0_0_#2E5E4E] ring-2 ring-[#2E5E4E]/20'
                                  : 'bg-white text-[#23211E] shadow-[3px_3px_0_0_#23211E]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-9 h-9 rounded-sm flex items-center justify-center shrink-0 font-bold text-sm border-2 border-[#23211E] ${
                                    node.completed
                                      ? 'bg-[#2E5E4E] text-[#FAF8F2]'
                                      : 'bg-[#215294] text-[#FAF8F2]'
                                  }`}
                                >
                                  {node.completed ? (
                                    <CheckCircle2 className="w-4 h-4" />
                                  ) : (
                                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                                  )}
                                </div>
                                <div className="text-left min-w-0">
                                  <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#9C5B2E]">
                                    {node.kind}
                                  </div>
                                  <div className="text-xs font-extrabold leading-snug text-[#23211E]">
                                    {node.title}
                                  </div>
                                </div>
                              </div>
                              <ArrowRight className="w-4 h-4 text-[#23211E] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                            </Link>
                          ) : (
                            <div className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-sm border-2 border-[#23211E]/35 bg-[#EDE4D3] text-[#5C5346] cursor-not-allowed">
                              <div className="w-9 h-9 rounded-sm bg-[#D8D0C1] border border-[#23211E]/30 flex items-center justify-center shrink-0">
                                <Lock className="w-4 h-4" />
                              </div>
                              <div className="text-left min-w-0">
                                <div className="font-mono text-[9px] font-bold uppercase tracking-wider">
                                  {node.kind}
                                </div>
                                <div className="text-xs font-bold leading-snug">{node.title}</div>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* RIGHT: Stats, Real Skill Mastery & Recent Activity */}
        <div className="lg:col-span-5 space-y-5">
          {/* 3 Compact HUD Counters */}
          <div className="grid grid-cols-3 gap-3">
            <div className="card-tactile p-3.5 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-500">Unlocked</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">
                {progression?.unlockedMissionIds.length ?? 2}/{missions.length || 8}
              </div>
            </div>
            <div className="card-tactile p-3.5 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-500">Delivered</div>
              <div className="text-2xl font-extrabold text-emerald-600 mt-1">
                {dashboard?.completedMissionsCount ?? 0}
              </div>
            </div>
            <div className="card-tactile p-3.5 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-500">Calls</div>
              <div className="text-2xl font-extrabold text-indigo-600 mt-1">
                {dashboard?.totalSessions ?? 0}
              </div>
            </div>
          </div>

          {/* Skill Mastery Card */}
          <div className="card-tactile p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Skill Mastery
              </div>
              <span className="text-[11px] font-mono text-slate-500">Real scores only</span>
            </div>

            <div className="space-y-3">
              {(dashboard?.skills ?? []).map((skill) => (
                <div key={skill.name}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800">
                      {skill.name}{' '}
                      <span className="text-[10px] font-mono text-slate-400">({skill.weight}%)</span>
                    </span>
                    <span className="font-mono font-bold text-slate-900">{skill.score}/100</span>
                  </div>
                  <div className="h-3 rounded-xs bg-[#EDE4D3] border border-[#23211E] overflow-hidden">
                    <div
                      className="h-full bg-[#2E5E4E] transition-all duration-500"
                      style={{ width: `${skill.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="card-tactile p-5 space-y-3">
            <div className="font-bold text-sm text-slate-900">Recent Client Calls</div>
            {dashboard?.recentSessions && dashboard.recentSessions.length > 0 ? (
              <div className="space-y-2">
                {dashboard.recentSessions.map((sess) => (
                  <Link
                    key={sess.sessionId}
                    to={`/missions/${sess.missionId}/meeting`}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border-2 border-slate-200 hover:border-slate-300 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {sess.missionTitle}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {sess.personaName} · {sess.discoveredCount}/{sess.totalDiscoverable} reqs
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-emerald-600 shrink-0">
                      {sess.satisfactionScore}%
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="p-5 text-center rounded-xl border-2 border-dashed border-slate-200 text-xs text-slate-500">
                Click <strong>Start Here</strong> on Level 1 to begin your first client call!
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
