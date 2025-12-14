import { useState, useEffect, useRef } from 'react';
import { Play, Pause, CheckCircle2, Circle, Plus, X, Maximize2, Minimize2 } from 'lucide-react';
import { supabase, Task } from './lib/supabase';

function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTaskName, setNewTaskName] = useState('');
  const [currentTask, setCurrentTask] = useState<Task | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [focusMode, setFocusMode] = useState(false);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    loadTasks();

    const subscription = supabase
      .channel('tasks_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => {
        loadTasks();
      })
      .subscribe();

    return () => {
      subscription.unsubscribe();
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const runningTask = tasks.find(t => t.is_running);
    if (runningTask && !currentTask) {
      setCurrentTask(runningTask);
      setElapsedTime(0);
      startTimer();
    } else if (!runningTask && timerRef.current) {
      stopTimer();
    }
  }, [tasks]);

  const loadTasks = async () => {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .order('position', { ascending: true });

    if (error) {
      console.error('Error loading tasks:', error);
      return;
    }

    setTasks(data || []);
  };

  const addTask = async () => {
    if (!newTaskName.trim()) return;

    const maxPosition = tasks.length > 0 ? Math.max(...tasks.map(t => t.position)) : -1;

    const { error } = await supabase
      .from('tasks')
      .insert({
        name: newTaskName,
        position: maxPosition + 1,
        total_time: 0,
        is_completed: false,
        is_running: false
      });

    if (error) {
      console.error('Error adding task:', error);
      return;
    }

    setNewTaskName('');
    loadTasks();
  };

  const deleteTask = async (id: string) => {
    const { error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting task:', error);
      return;
    }

    loadTasks();
  };

  const startTimer = () => {
    if (timerRef.current) return;

    startTimeRef.current = Date.now() - elapsedTime * 1000;

    timerRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      setElapsedTime(elapsed);
    }, 100);
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTask = async (task: Task) => {
    await supabase
      .from('tasks')
      .update({ is_running: false })
      .neq('id', task.id);

    await supabase
      .from('tasks')
      .update({ is_running: true })
      .eq('id', task.id);

    setCurrentTask(task);
    setElapsedTime(0);
    startTimer();
    loadTasks();
  };

  const pauseTask = async () => {
    if (!currentTask) return;

    const newTotalTime = currentTask.total_time + elapsedTime;

    await supabase
      .from('tasks')
      .update({
        is_running: false,
        total_time: newTotalTime
      })
      .eq('id', currentTask.id);

    stopTimer();
    setElapsedTime(0);
    setCurrentTask(null);
    loadTasks();
  };

  const completeTask = async () => {
    if (!currentTask) return;

    const newTotalTime = currentTask.total_time + elapsedTime;

    await supabase
      .from('tasks')
      .update({
        is_running: false,
        is_completed: true,
        total_time: newTotalTime
      })
      .eq('id', currentTask.id);

    stopTimer();
    setElapsedTime(0);
    setCurrentTask(null);
    loadTasks();
  };

  const toggleComplete = async (task: Task) => {
    await supabase
      .from('tasks')
      .update({ is_completed: !task.is_completed })
      .eq('id', task.id);

    loadTasks();
  };

  const formatTime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatTimeShort = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const todoTasks = tasks.filter(t => !t.is_completed && !t.is_running);
  const inProgressTasks = tasks.filter(t => t.is_running);
  const doneTasks = tasks.filter(t => t.is_completed);
  const allTasksCompleted = tasks.length > 0 && doneTasks.length === tasks.length;

  if (focusMode) {
    return (
      <div className="min-h-screen bg-[#1a1a1a] text-white flex items-center justify-center relative overflow-hidden">
        {currentTask && (
          <>
            <div className="fixed top-6 right-6 bg-gradient-to-br from-[#242424] to-[#1a1a1a] rounded-xl px-6 py-4 border border-[#333] shadow-2xl z-50">
              <div className="flex items-center gap-4">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wide">Current Task</div>
                  <div className="text-sm font-semibold">{currentTask.name}</div>
                </div>
                <div className="text-2xl font-mono font-bold text-blue-400 ml-4">
                  {formatTime(elapsedTime)}
                </div>
              </div>
            </div>

            <button
              onClick={() => setFocusMode(false)}
              className="fixed top-6 left-6 bg-[#242424] hover:bg-[#333] rounded-lg p-2 border border-[#333] transition-colors z-50"
              title="Exit Focus Mode"
            >
              <Minimize2 size={18} />
            </button>

            <div className="fixed bottom-12 left-1/2 transform -translate-x-1/2 flex gap-3 z-50">
              <button
                onClick={pauseTask}
                className="bg-yellow-600 hover:bg-yellow-700 rounded-lg px-6 py-3 text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg"
              >
                <Pause size={18} />
                Pause
              </button>
              <button
                onClick={completeTask}
                className="bg-green-600 hover:bg-green-700 rounded-lg px-6 py-3 text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg"
              >
                <CheckCircle2 size={18} />
                Complete
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1a1a1a] text-white p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold">Tasks</h1>
          <div className="flex gap-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={newTaskName}
                onChange={(e) => setNewTaskName(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && addTask()}
                placeholder="Add new task..."
                className="bg-[#242424] border border-[#333] rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500 placeholder-gray-500"
              />
              <button
                onClick={addTask}
                className="bg-blue-600 hover:bg-blue-700 rounded-lg p-2 transition-colors"
              >
                <Plus size={18} />
              </button>
            </div>
          </div>
        </div>

        {allTasksCompleted && tasks.length > 0 ? (
          <div className="flex flex-col items-center justify-center min-h-96 gap-4">
            <div className="text-6xl">🎉</div>
            <div className="text-3xl font-bold">Whoooo!!</div>
            <div className="text-lg text-gray-400">All tasks done for the day!</div>
            <button className="bg-green-600 hover:bg-green-700 rounded-lg px-6 py-3 text-base font-semibold transition-colors mt-4">
              Go Relax
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-6">
            <div>
              <div className="bg-[#242424] rounded-lg p-4 mb-4 border border-[#333]">
                <h2 className="text-sm font-bold text-gray-300 uppercase tracking-wider">To Do ({todoTasks.length})</h2>
              </div>
              <div className="space-y-3 min-h-96">
                {todoTasks.map((task) => (
                  <div
                    key={task.id}
                    className="bg-[#242424] border border-[#333] rounded-lg p-3 group hover:border-blue-500 transition-all hover:shadow-lg hover:shadow-blue-500/10"
                  >
                    <div className="flex items-start gap-3 mb-2">
                      <button
                        onClick={() => toggleComplete(task)}
                        className="flex-shrink-0 mt-0.5"
                      >
                        <Circle size={18} className="text-gray-500 hover:text-blue-400 transition-colors" />
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium break-words">{task.name}</p>
                      </div>
                      <button
                        onClick={() => deleteTask(task.id)}
                        className="text-gray-500 hover:text-red-500 transition-colors flex-shrink-0 opacity-0 group-hover:opacity-100"
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <button
                      onClick={() => startTask(task)}
                      className="w-full bg-blue-600 hover:bg-blue-700 rounded px-3 py-1.5 text-xs font-semibold transition-colors flex items-center justify-center gap-2"
                    >
                      <Play size={14} />
                      Start
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="bg-[#242424] rounded-lg p-4 mb-4 border border-blue-500/30">
                <h2 className="text-sm font-bold text-blue-400 uppercase tracking-wider">In Progress ({inProgressTasks.length})</h2>
              </div>
              <div className="space-y-3 min-h-96">
                {inProgressTasks.map((task) => (
                  <div
                    key={task.id}
                    className="bg-gradient-to-br from-blue-900/30 to-blue-900/10 border border-blue-500/50 rounded-lg p-3 group"
                  >
                    <div className="flex items-start gap-3 mb-3">
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse mt-1.5 flex-shrink-0"></div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium break-words">{task.name}</p>
                        <p className="text-xs text-blue-400 mt-1 font-mono">
                          {formatTime(task.total_time + (task.id === currentTask?.id ? elapsedTime : 0))}
                        </p>
                      </div>
                      <button
                        onClick={() => deleteTask(task.id)}
                        className="text-gray-500 hover:text-red-500 transition-colors flex-shrink-0 opacity-0 group-hover:opacity-100"
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={pauseTask}
                        className="flex-1 bg-yellow-600 hover:bg-yellow-700 rounded px-2 py-1.5 text-xs font-semibold transition-colors flex items-center justify-center gap-1"
                      >
                        <Pause size={13} />
                        Pause
                      </button>
                      <button
                        onClick={completeTask}
                        className="flex-1 bg-green-600 hover:bg-green-700 rounded px-2 py-1.5 text-xs font-semibold transition-colors flex items-center justify-center gap-1"
                      >
                        <CheckCircle2 size={13} />
                        Done
                      </button>
                      <button
                        onClick={() => currentTask?.id === task.id && setFocusMode(true)}
                        disabled={currentTask?.id !== task.id}
                        className="bg-[#333] hover:bg-[#444] disabled:opacity-50 disabled:cursor-not-allowed rounded px-2 py-1.5 transition-colors"
                      >
                        <Maximize2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="bg-[#242424] rounded-lg p-4 mb-4 border border-green-500/30">
                <h2 className="text-sm font-bold text-green-400 uppercase tracking-wider">Done ({doneTasks.length})</h2>
              </div>
              <div className="space-y-3 min-h-96">
                {doneTasks.map((task) => (
                  <div
                    key={task.id}
                    className="bg-[#242424]/50 border border-[#333] rounded-lg p-3 group opacity-60 hover:opacity-100 transition-opacity"
                  >
                    <div className="flex items-start gap-3 mb-2">
                      <button
                        onClick={() => toggleComplete(task)}
                        className="flex-shrink-0 mt-0.5"
                      >
                        <CheckCircle2 size={18} className="text-green-500 hover:text-blue-400 transition-colors" />
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium line-through text-gray-500 break-words">{task.name}</p>
                        <p className="text-xs text-gray-500 mt-1">{formatTimeShort(task.total_time)}</p>
                      </div>
                      <button
                        onClick={() => deleteTask(task.id)}
                        className="text-gray-500 hover:text-red-500 transition-colors flex-shrink-0 opacity-0 group-hover:opacity-100"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
