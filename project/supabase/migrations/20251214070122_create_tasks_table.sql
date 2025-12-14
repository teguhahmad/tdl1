/*
  # Create tasks table for Todo List Time Tracker

  1. New Tables
    - `tasks`
      - `id` (uuid, primary key)
      - `name` (text) - Task name
      - `total_time` (integer) - Total time spent in seconds
      - `is_completed` (boolean) - Whether task is completed
      - `is_running` (boolean) - Whether task timer is currently running
      - `position` (integer) - Order of tasks in the list
      - `created_at` (timestamptz) - Creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp

  2. Security
    - Enable RLS on `tasks` table
    - Add policies for public access (since no auth is implemented)
*/

CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  total_time integer DEFAULT 0,
  is_completed boolean DEFAULT false,
  is_running boolean DEFAULT false,
  position integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view tasks"
  ON tasks
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Anyone can insert tasks"
  ON tasks
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Anyone can update tasks"
  ON tasks
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete tasks"
  ON tasks
  FOR DELETE
  TO anon
  USING (true);