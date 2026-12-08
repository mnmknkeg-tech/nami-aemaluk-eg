/**
 * The Ticket domain type for the CRM tickets page — extracted verbatim.
 */

export type Ticket = {
  id: string;
  subject: string;
  subjectAr: string;
  description: string;
  customerName: string;
  customerEmail: string;
  status: 'open' | 'in_progress' | 'pending' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  assignedTo: string;
  department: string;
  dueDate: string;
  resolvedDate: string;
  responseTime: number;
  satisfaction: number;
  attachments: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
};
