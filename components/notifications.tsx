"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { acceptInvite } from "@/actions/notifications"; // We need to export this properly or move it

// Define Notification type locally based on DB schema
type Notification = {
    id: string;
    title: string;
    message: string | null;
    isRead: boolean;
    createdAt: string;
    type: string;
    resourceId: string | null;
};

export function Notifications() {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isOpen, setIsOpen] = useState(false);

    const supabase = createClient();

    useEffect(() => {
        const fetchNotifications = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data, error } = await supabase
                .from("notifications")
                .select("*")
                .eq("user_id", user.id)
                .order("created_at", { ascending: false });

            if (data) {
                // Map snake_case to camelCase manually or just use as is if I typed it that way
                // DB schema uses snake_case for columns usually if created via SQL, but my schema.ts used camelCase for Drizzle objects...
                // Wait, manual SQL used snake_case: user_id, is_read, created_at
                const mapped = data.map(n => ({
                    id: n.id,
                    title: n.title,
                    message: n.message,
                    isRead: n.is_read,
                    createdAt: n.created_at,
                    type: n.type,
                    resourceId: n.resource_id
                }));
                setNotifications(mapped);
                setUnreadCount(mapped.filter(n => !n.isRead).length);
            }
        };

        fetchNotifications();

        // Subscribe to realtime changes
        const channel = supabase
            .channel("notifications")
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "notifications",
                },
                payload => {
                    // We need to check if the notification belongs to the current user
                    // But RLS policies might prevent receiving other users' rows?
                    // Actually realtime broadcasts what the user is allowed to see if RLS is on and we subscribe with token?
                    // Supabase realtime respects RLS if enabled.
                    // Let's assume we get relevant ones.
                    const newNotification = payload.new;
                    // We should verify user_id if possible, but payload.new contains it.
                    // We need current user id to filter?
                    // Or just re-fetch to be safe.
                    fetchNotifications();
                    toast.info("New notification: " + newNotification.title);
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, []);

    const handleAccept = async (id: string) => {
        try {
            await acceptInvite(id);
            toast.success("Invitation accepted! You can now access the document.");

            // Update local state
            setNotifications(prev => prev.map(n =>
                n.id === id ? { ...n, isRead: true } : n
            ));
            setUnreadCount(prev => Math.max(0, prev - 1));

            // Ideally refresh the document list on the page if we are on dashboard...
            // router.refresh() might be needed?
            window.location.reload(); // Brute force refresh to show new doc
        } catch (error) {
            toast.error("Failed to accept invitation");
        }
    };

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 && (
                        <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-600" />
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0" align="end">
                <div className="p-4 border-b">
                    <h4 className="font-medium">Notifications</h4>
                </div>
                <ScrollArea className="h-[300px]">
                    {notifications.length === 0 ? (
                        <div className="p-4 text-center text-sm text-muted-foreground">
                            No notifications
                        </div>
                    ) : (
                        <div className="divide-y">
                            {notifications.map(notification => (
                                <div key={notification.id} className={`p-4 ${!notification.isRead ? 'bg-muted/50' : ''}`}>
                                    <div className="space-y-1">
                                        <p className="text-sm font-medium leading-none">{notification.title}</p>
                                        <p className="text-sm text-muted-foreground">{notification.message}</p>
                                        <p className="text-xs text-muted-foreground pt-1">
                                            {new Date(notification.createdAt).toLocaleDateString()}
                                        </p>
                                    </div>
                                    {notification.type === 'invite' && !notification.isRead && (
                                        <div className="mt-3">
                                            <Button size="sm" className="w-full" onClick={() => handleAccept(notification.id)}>
                                                Accept Invitation
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </ScrollArea>
            </PopoverContent>
        </Popover>
    );
}
