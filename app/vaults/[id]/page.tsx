"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import { useSocket } from "@/hooks/use-socket";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, Plus, Sparkles } from "lucide-react";

type Source = {
    id: string;
    title: string;
    url: string;
    citation: string;
    createdAt: string;
};

export default function VaultDetailPage() {
    const params = useParams();
    const vaultId = params.id as string;
    const socket = useSocket(vaultId);
    const [vault, setVault] = useState<any>(null);
    const [sources, setSources] = useState<Source[]>([]);
    const [loading, setLoading] = useState(true);
    const [newSourceUrl, setNewSourceUrl] = useState("");
    const [isAiGenerating, setIsAiGenerating] = useState(false);

    useEffect(() => {
        const fetchData = async () => {
            try {
                // In a real app, we'd have a specific endpoint for vault details + sources
                // For now, re-using getVaults is inefficient, so we'll mock the fetch or assume an endpoint exists
                // Let's implement GET /api/vaults/:id in backend if not already
                const res = await api.get(`/vaults/${vaultId}`);
                setVault(res.data.vault);
                setSources(res.data.sources || []);
            } catch (error) {
                console.error(error);
                toast.error("Failed to load vault");
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [vaultId]);

    useEffect(() => {
        if (!socket) return;

        socket.on("source_added", (newSource: Source) => {
            setSources((prev) => [newSource, ...prev]);
            toast.info("New source added by collaborator");
        });

        return () => {
            socket.off("source_added");
        };
    }, [socket]);

    const addSource = async () => {
        if (!newSourceUrl) return;
        setIsAiGenerating(true);
        try {
            // 1. Call AI Agent to get metadata/citation (Mocked)
            const aiRes = await api.post("/ai/citation", { url: newSourceUrl });
            const { title, citation, metadata } = aiRes.data;

            // 2. Create Source
            await api.post("/research/sources", {
                vaultId,
                title,
                url: newSourceUrl,
                citation,
                metadata
            });

            setNewSourceUrl("");
            toast.success("Source added with AI citation!");
        } catch (error) {
            console.error(error);
            toast.error("Failed to add source");
        } finally {
            setIsAiGenerating(false);
        }
    };

    if (loading) return <div className="p-8">Loading...</div>;
    if (!vault) return <div className="p-8">Vault not found</div>;

    return (
        <div className="container mx-auto p-8">
            <div className="mb-8">
                <h1 className="text-3xl font-bold">{vault.name}</h1>
                <p className="text-muted-foreground">{vault.description}</p>
            </div>

            <div className="flex gap-4 mb-8">
                <Input
                    placeholder="Paste URL to add source..."
                    value={newSourceUrl}
                    onChange={(e) => setNewSourceUrl(e.target.value)}
                    className="max-w-md"
                />
                <Button onClick={addSource} disabled={isAiGenerating}>
                    {isAiGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                    Auto-Cite & Add
                </Button>
            </div>

            <div className="grid grid-cols-1 gap-4">
                {sources.map((source) => (
                    <Card key={source.id}>
                        <CardHeader>
                            <CardTitle className="text-lg"><a href={source.url} target="_blank" className="hover:underline">{source.title}</a></CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-sm text-muted-foreground italic">{source.citation}</p>
                        </CardContent>
                    </Card>
                ))}
                {sources.length === 0 && (
                    <div className="text-center p-8 text-muted-foreground border border-dashed rounded-lg">
                        No sources yet. Add one above!
                    </div>
                )}
            </div>
        </div>
    );
}
