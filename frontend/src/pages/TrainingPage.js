import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, Video, Plus, Trash2, Loader2, Play, ExternalLink } from "lucide-react";

const TrainingPage = () => {
  const { getAuthHeader, API_URL, user } = useAuth();
  const navigate = useNavigate();
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [newVideo, setNewVideo] = useState({
    title: "",
    video_url: "",
    description: "",
  });

  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async () => {
    try {
      const response = await axios.get(`${API_URL}/training-videos`, {
        headers: getAuthHeader(),
      });
      setVideos(response.data);
    } catch (error) {
      console.error("Error fetching videos:", error);
      toast.error("Failed to load training videos");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateVideo = async (e) => {
    e.preventDefault();
    if (!newVideo.title || !newVideo.video_url) {
      toast.error("Please fill required fields");
      return;
    }

    setCreating(true);
    try {
      await axios.post(`${API_URL}/training-videos`, newVideo, {
        headers: getAuthHeader(),
      });
      toast.success("Training video added successfully!");
      setShowCreateDialog(false);
      setNewVideo({ title: "", video_url: "", description: "" });
      fetchVideos();
    } catch (error) {
      console.error("Error creating video:", error);
      toast.error(error.response?.data?.detail || "Failed to add video");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteVideo = async (videoId) => {
    try {
      await axios.delete(`${API_URL}/training-videos/${videoId}`, {
        headers: getAuthHeader(),
      });
      toast.success("Video deleted successfully!");
      fetchVideos();
    } catch (error) {
      console.error("Error deleting video:", error);
      toast.error("Failed to delete video");
    }
  };

  const getEmbedUrl = (url) => {
    // Convert YouTube watch URLs to embed URLs
    if (url.includes("youtube.com/watch")) {
      const videoId = url.split("v=")[1]?.split("&")[0];
      return `https://www.youtube.com/embed/${videoId}`;
    }
    if (url.includes("youtu.be/")) {
      const videoId = url.split("youtu.be/")[1]?.split("?")[0];
      return `https://www.youtube.com/embed/${videoId}`;
    }
    return url;
  };

  if (loading) {
    return (
      <Layout title="Training Videos">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  const isManager = user?.role === "manager";

  return (
    <Layout title="Training Videos">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate(-1)} data-testid="training-back-btn">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>

          {isManager && (
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button data-testid="add-video-btn">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Video
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Add Training Video</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateVideo} className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label>Video Title *</Label>
                    <Input
                      value={newVideo.title}
                      onChange={(e) => setNewVideo({ ...newVideo, title: e.target.value })}
                      placeholder="Enter video title"
                      data-testid="video-title"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Video URL *</Label>
                    <Input
                      value={newVideo.video_url}
                      onChange={(e) => setNewVideo({ ...newVideo, video_url: e.target.value })}
                      placeholder="YouTube or video URL"
                      data-testid="video-url"
                    />
                    <p className="text-xs text-muted-foreground">
                      Supports YouTube links or direct embed URLs
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Description (Optional)</Label>
                    <Textarea
                      value={newVideo.description}
                      onChange={(e) => setNewVideo({ ...newVideo, description: e.target.value })}
                      placeholder="Brief description of the video"
                      rows={3}
                      data-testid="video-description"
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={creating} data-testid="submit-video">
                    {creating ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      "Add Video"
                    )}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Header */}
        <Card className="card-shadow bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
          <CardContent className="py-6">
            <div className="flex items-center gap-4">
              <div className="p-4 rounded-2xl bg-primary/20">
                <Video className="w-8 h-8 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Training Center</h2>
                <p className="text-muted-foreground">Watch training videos to improve your skills</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Video Player Dialog */}
        <Dialog open={!!selectedVideo} onOpenChange={() => setSelectedVideo(null)}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>{selectedVideo?.title}</DialogTitle>
            </DialogHeader>
            <div className="aspect-video mt-4">
              <iframe
                src={selectedVideo ? getEmbedUrl(selectedVideo.video_url) : ""}
                className="w-full h-full rounded-lg"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            {selectedVideo?.description && (
              <p className="text-muted-foreground mt-4">{selectedVideo.description}</p>
            )}
          </DialogContent>
        </Dialog>

        {/* Videos Grid */}
        {videos.length === 0 ? (
          <Card className="card-shadow">
            <CardContent className="flex flex-col items-center justify-center py-16">
              <Video className="w-16 h-16 text-muted-foreground/30 mb-4" />
              <p className="text-lg font-medium text-muted-foreground">No training videos yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Check back later for training content
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {videos.map((video, index) => (
              <Card
                key={video.id}
                className="card-shadow hover:card-shadow-hover transition-all animate-fade-in overflow-hidden group"
                style={{ animationDelay: `${index * 50}ms` }}
                data-testid={`video-card-${index}`}
              >
                <div
                  className="aspect-video bg-muted relative cursor-pointer"
                  onClick={() => setSelectedVideo(video)}
                >
                  <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40 transition-colors">
                    <div className="w-16 h-16 rounded-full bg-primary/90 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Play className="w-8 h-8 text-white ml-1" />
                    </div>
                  </div>
                  <img
                    src={`https://img.youtube.com/vi/${
                      video.video_url.includes("youtube.com")
                        ? video.video_url.split("v=")[1]?.split("&")[0]
                        : video.video_url.includes("youtu.be/")
                        ? video.video_url.split("youtu.be/")[1]?.split("?")[0]
                        : video.video_url.includes("embed/")
                        ? video.video_url.split("embed/")[1]?.split("?")[0]
                        : ""
                    }/hqdefault.jpg`}
                    alt={video.title}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                </div>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1 flex-1 pr-2">
                      <h3 className="font-semibold line-clamp-2">{video.title}</h3>
                      {video.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {video.description}
                        </p>
                      )}
                    </div>
                    {isManager && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteVideo(video.id)}
                        className="text-destructive hover:text-destructive flex-shrink-0"
                        data-testid={`delete-video-${index}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full mt-3"
                    onClick={() => setSelectedVideo(video)}
                    data-testid={`watch-video-${index}`}
                  >
                    <Play className="w-4 h-4 mr-2" />
                    Watch Video
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default TrainingPage;
