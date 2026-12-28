"use client";

import React, { useState } from 'react';
import {
    Linkedin,
    Twitter,
    Github,
    GraduationCap,
    Award
} from "lucide-react";
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import Image from 'next/image';

type TeamMember = {
    id: string;
    name: string;
    role: string;
    image: string;
    education: string;
    bio: string;
    socials: {
        linkedin?: string;
        twitter?: string;
        github?: string;
    };
};

const teamMembers: TeamMember[] = [
    {
        id: 'jesse',
        name: 'Arigbo Jesse',
        role: 'Founder & Owner',
        image: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?q=80&w=1974&auto=format&fit=crop',
        education: 'B.Sc. Computer Science',
        bio: 'Visionary founder of Lodger, an Ancients company. Jesse is a computer science graduate dedicated to revolutionizing student housing through cutting-edge technology and a commitment to transparency.',
        socials: {
            linkedin: 'https://linkedin.com',
            twitter: 'https://twitter.com',
            github: 'https://github.com'
        }
    },
    {
        id: 'daniel',
        name: 'Daniel Oye',
        role: 'Co-founder & Software Engineer',
        image: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=1974&auto=format&fit=crop',
        education: 'B.Sc. Microbiology',
        bio: 'A software engineer and co-founder with a unique analytical background. Daniel brings technical precision and a data-driven approach to building Lodger\'s robust platforms.',
        socials: {
            linkedin: 'https://linkedin.com',
            twitter: 'https://twitter.com'
        }
    },
    {
        id: 'sammie',
        name: 'Sammie (Sampha)',
        role: 'Co-founder & Lead Designer',
        image: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?q=80&w=1974&auto=format&fit=crop',
        education: 'B.Sc. Computer Science',
        bio: 'Sammie, also known as Sampha, is the creative force behind Lodger. With a background in computer science, he ensures a premium, intuitive, and seamless experience for every user.',
        socials: {
            linkedin: 'https://linkedin.com',
            github: 'https://github.com'
        }
    }
];

export default function AboutTeam() {
    const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);

    return (
        <div className="space-y-32">
            {/* Team Section */}
            <section className="container mx-auto px-4">
                <div className="flex flex-col md:flex-row justify-between items-end mb-20 gap-8">
                    <div className="max-w-2xl">
                        <div className="h-1.5 w-12 bg-primary rounded-full mb-6" />
                        <h2 className="font-headline text-4xl md:text-5xl font-bold tracking-tight">Meet our <span className="text-primary italic">Founding Team</span></h2>
                        <p className="mt-6 text-xl text-muted-foreground leading-relaxed">
                            A team of passionate designers, engineers, and strategists building the future of student housing.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                    {teamMembers.map((member) => {
                        const isExpanded = expandedMemberId === member.id;

                        return (
                            <div
                                key={member.id}
                                className={cn(
                                    "relative min-h-[500px] flex flex-col rounded-[2.5rem] overflow-hidden transition-all duration-500 ease-in-out group",
                                    "border border-border/50 bg-card/50 backdrop-blur-sm",
                                    isExpanded ? "shadow-2xl ring-2 ring-primary/20 scale-[1.02]" : "shadow-xl hover:shadow-2xl hover:-translate-y-2"
                                )}
                            >
                                {/* Member Image Container */}
                                <div className={cn(
                                    "relative transition-all duration-700 ease-in-out overflow-hidden flex-shrink-0",
                                    isExpanded ? "h-64" : "h-72"
                                )}>
                                    <Image
                                        src={member.image}
                                        alt={member.name}
                                        fill
                                        sizes="(max-width: 768px) 50vw, 25vw"
                                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                                    <div className="absolute bottom-6 left-8 text-white">
                                        <h3 className="text-2xl font-bold font-headline">{member.name}</h3>
                                        <p className="text-primary-foreground/80 font-medium text-sm mt-1 uppercase tracking-wider">{member.role}</p>
                                    </div>
                                </div>

                                {/* Content Area */}
                                <div className="flex flex-col flex-1 p-8">
                                    <div className="flex-1">
                                        <div className="space-y-6">
                                            <div className="space-y-2">
                                                <div className="flex items-center gap-2 text-primary font-bold text-[10px] uppercase tracking-widest">
                                                    <GraduationCap className="h-3 w-3" /> Education
                                                </div>
                                                <p className="text-sm font-medium leading-normal">{member.education}</p>
                                            </div>

                                            <div className="space-y-2 transition-all duration-500">
                                                <div className="flex items-center gap-2 text-muted-foreground font-bold text-[10px] uppercase tracking-widest">
                                                    <Award className="h-3 w-3" /> Background
                                                </div>
                                                <p className={cn(
                                                    "text-sm text-muted-foreground leading-relaxed transition-all duration-500",
                                                    isExpanded ? "" : "line-clamp-3"
                                                )}>
                                                    {member.bio}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Footer / Actions */}
                                    <div className="mt-8 pt-6 border-t border-border/50 flex items-center justify-between">
                                        <div className="flex gap-4">
                                            {member.socials.linkedin && (
                                                <a href={member.socials.linkedin} target="_blank" className="text-muted-foreground hover:text-primary transition-colors">
                                                    <Linkedin className="h-5 w-5" />
                                                </a>
                                            )}
                                            {member.socials.twitter && (
                                                <a href={member.socials.twitter} target="_blank" className="text-muted-foreground hover:text-primary transition-colors">
                                                    <Twitter className="h-5 w-5" />
                                                </a>
                                            )}
                                            {member.socials.github && (
                                                <a href={member.socials.github} target="_blank" className="text-muted-foreground hover:text-primary transition-colors">
                                                    <Github className="h-5 w-5" />
                                                </a>
                                            )}
                                        </div>

                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="text-primary hover:text-primary hover:bg-primary/5 rounded-full font-bold"
                                            onClick={() => setExpandedMemberId(isExpanded ? null : member.id)}
                                        >
                                            {isExpanded ? "See Less" : "Learn More"}
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>


        </div>
    );
}
