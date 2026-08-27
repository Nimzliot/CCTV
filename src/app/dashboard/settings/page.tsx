'use client';

import { useEffect, useState } from 'react';
import { AppSidebar } from '@/components/app-sidebar';
import { Header } from '@/components/header';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Mail,
  Plus,
  Trash2,
  Send,
  CheckCircle2,
  AlertCircle,
  Building,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getCampusName, setCampusName } from '@/lib/supabase';
import {
  ensureTenantApiKey,
  fetchEmailSettings,
  updateEmailSettings,
  sendTestEmail,
  EmailSettings,
} from '@/lib/backend-api';

export default function SettingsPage() {
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [campus, setCampus] = useState('');

  // Email Notification State
  const [emailSettings, setEmailSettings] = useState<EmailSettings | null>(null);
  const [recipients, setRecipients] = useState<string[]>([]);
  const [newRecipientInput, setNewRecipientInput] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  const { toast } = useToast();

  useEffect(() => {
    setCampus(getCampusName());
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const apiKey = await ensureTenantApiKey();
      const settings = await fetchEmailSettings(apiKey);
      setEmailSettings(settings);
      setRecipients(settings.recipients || []);
    } catch (err: any) {
      console.error('Failed to load email settings', err);
    }
  };

  const handleSaveCampus = () => {
    setCampusName(campus.trim());
    toast({
      title: 'Settings saved',
      description: 'Campus display name and preferences updated.',
    });
  };

  const handleAddRecipient = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = newRecipientInput.trim();
    if (!val) return;

    if (!val.includes('@')) {
      toast({
        title: 'Invalid Email',
        description: 'Please enter a valid email address.',
        variant: 'destructive',
      });
      return;
    }

    if (recipients.includes(val)) {
      toast({
        title: 'Email Exists',
        description: 'This email is already in the recipient list.',
      });
      return;
    }

    if (recipients.length >= 5) {
      toast({
        title: 'Maximum Limit Reached',
        description: 'You can specify up to 5 client recipient emails for demo notifications.',
        variant: 'destructive',
      });
      return;
    }

    setRecipients([...recipients, val]);
    setNewRecipientInput('');
  };

  const handleRemoveRecipient = (emailToRemove: string) => {
    setRecipients(recipients.filter((email) => email !== emailToRemove));
  };

  const handleSaveEmailSettings = async () => {
    if (recipients.length === 0) {
      toast({
        title: 'Recipient List Empty',
        description: 'Please add at least one client recipient email address.',
        variant: 'destructive',
      });
      return;
    }

    setSavingEmail(true);
    try {
      const apiKey = await ensureTenantApiKey();
      const updated = await updateEmailSettings(apiKey, recipients);
      setEmailSettings(updated);
      setRecipients(updated.recipients);
      toast({
        title: 'Email Alert Recipients Saved!',
        description: `Successfully configured ${updated.recipients.length} client recipient email address(es).`,
      });
    } catch (err: any) {
      toast({
        title: 'Save Failed',
        description: err?.message || 'Could not update email recipients.',
        variant: 'destructive',
      });
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSendTestEmail = async () => {
    setSendingTest(true);
    try {
      const apiKey = await ensureTenantApiKey();
      const res = await sendTestEmail(apiKey, recipients);
      toast({
        title: 'Test Email Triggered!',
        description: res.detail || 'Test notification email dispatched.',
      });
    } catch (err: any) {
      toast({
        title: 'Test Email Failed',
        description: err?.message || 'Could not send test email.',
        variant: 'destructive',
      });
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="page-shell soft-grid flex min-h-screen w-full bg-muted/40">
      <AppSidebar isSidebarOpen={isSidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex flex-1 flex-col">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="surface-enter flex-1 overflow-y-auto p-4 md:p-8 space-y-6">
          {/* Header Title */}
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight font-headline flex items-center gap-2">
              <Building className="h-7 w-7 text-primary" />
              Settings & Email Configuration
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Configure campus details, Gmail SMTP credentials, and multi-client notification emails.
            </p>
          </div>

          <div className="grid gap-6 max-w-4xl">
            {/* Campus Profile Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="font-headline text-lg">Campus Profile</CardTitle>
                <CardDescription>Manage display name and organizational preferences.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2 max-w-md">
                  <Label htmlFor="campus-name">Campus Name</Label>
                  <Input
                    id="campus-name"
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                    placeholder="Enter campus name"
                  />
                </div>
                <Button onClick={handleSaveCampus}>Save Campus Profile</Button>
              </CardContent>
            </Card>

            {/* Multi-Client Gmail Alert Notifications Settings */}
            <Card className="panel-hero border-primary/20">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="font-headline text-lg flex items-center gap-2">
                    <Mail className="h-5 w-5 text-primary" />
                    Multi-Client Gmail Alert Notifications (SMTP)
                  </CardTitle>
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                    Gmail Active
                  </Badge>
                </div>
                <CardDescription>
                  Configure up to 4–5 client recipient emails. When vehicles, license plates, or security anomalies are detected, Gmail will dispatch automated emails to all listed clients.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Sender Status Banner */}
                <div className="p-4 rounded-lg bg-muted/60 border border-border/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                    <div>
                      <p className="text-sm font-medium">Sender Gmail Configuration</p>
                      <p className="text-xs text-muted-foreground">
                        Sender Account: <span className="font-mono text-primary">{emailSettings?.smtp_user || 'Configured via .env'}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground bg-background/80 px-2.5 py-1 rounded border border-border">
                    Host: <span className="font-mono text-foreground">smtp.gmail.com:587</span>
                  </div>
                </div>

                {/* Recipient Emails List Management */}
                <div className="space-y-3">
                  <Label className="text-sm font-semibold flex items-center justify-between">
                    <span>Client Recipient Email List (Max 5)</span>
                    <span className="text-xs font-normal text-muted-foreground">
                      {recipients.length}/5 emails added
                    </span>
                  </Label>

                  {/* Add Input Form */}
                  <form onSubmit={handleAddRecipient} className="flex gap-2 max-w-lg">
                    <Input
                      type="email"
                      placeholder="Enter client email (e.g. client@company.com)"
                      value={newRecipientInput}
                      onChange={(e) => setNewRecipientInput(e.target.value)}
                      disabled={recipients.length >= 5}
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      disabled={recipients.length >= 5 || !newRecipientInput.trim()}
                      className="gap-1"
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </Button>
                  </form>

                  {/* Badges / Email Chips List */}
                  <div className="space-y-2 pt-2">
                    {recipients.length === 0 ? (
                      <div className="text-xs text-muted-foreground flex items-center gap-1.5 p-3 rounded-md bg-muted/40 border border-dashed">
                        <AlertCircle className="h-4 w-4 text-amber-400" />
                        No recipient emails added yet. Enter emails above to receive automated alerts.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {recipients.map((email, idx) => (
                          <div
                            key={email}
                            className="flex items-center justify-between p-2.5 rounded-md bg-background border border-border/80 shadow-sm text-sm"
                          >
                            <div className="flex items-center gap-2 overflow-hidden">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">
                                {idx + 1}
                              </span>
                              <span className="font-mono text-xs truncate">{email}</span>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleRemoveRecipient(email)}
                              className="h-7 w-7 p-0 text-red-400 hover:bg-red-500/10 hover:text-red-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Save and Test Buttons */}
                <div className="pt-4 border-t border-border/60 flex flex-wrap items-center gap-3">
                  <Button
                    onClick={handleSaveEmailSettings}
                    disabled={savingEmail}
                    className="glow-pill gap-2"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {savingEmail ? 'Saving Preferences...' : 'Save Email Notification Settings'}
                  </Button>

                  <Button
                    variant="outline"
                    onClick={handleSendTestEmail}
                    disabled={sendingTest || recipients.length === 0}
                    className="gap-2 border-blue-500/30 hover:bg-blue-500/10 hover:text-blue-400"
                  >
                    <Send className={`h-4 w-4 text-blue-400 ${sendingTest ? 'animate-pulse' : ''}`} />
                    {sendingTest ? 'Sending Test Mail...' : 'Send Test Email to All Clients'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
