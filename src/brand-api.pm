package PVE::API2::MarleybopBrand;

# pvetheme: the node header's logo and title, for the upload in the theme picker.
# Installed as /usr/share/perl5/PVE/API2/MarleybopBrand.pm and mounted at
# /nodes/{node}/marleybop-brand by "pvetheme upload on"; "pvetheme upload off" removes both.
#
# The work is done by the pvetheme command itself ("pvetheme logo" / "pvetheme title"), which
# only writes the logo file and a small JSON file: nothing is rebuilt and no service reloaded.
# Uploads are PNG only, checked by their signature here: an SVG has its own URL on this origin,
# where a script inside it would run, so the browser turns SVGs into PNGs before sending.

use strict;
use warnings;

use MIME::Base64;

use PVE::JSONSchema qw(get_standard_option);
use PVE::RESTHandler;
use PVE::Tools qw(run_command);

use base qw(PVE::RESTHandler);

my $BIN = '/usr/local/sbin/pvetheme';
my $ETC = '/etc/pvetheme';
my $TITLE = '[A-Za-z0-9 &()._,+:/-]{1,40}';
my $MAX_PNG = 300 * 1024;

__PACKAGE__->register_method({
    name => 'get_brand',
    path => '',
    method => 'GET',
    description => "The node header's logo and title set with pvetheme.",
    permissions => { check => ['perm', '/nodes/{node}', ['Sys.Audit']] },
    proxyto => 'node',
    parameters => {
        additionalProperties => 0,
        properties => { node => get_standard_option('pve-node') },
    },
    returns => {
        type => 'object',
        properties => {
            title => { type => 'string', optional => 1 },
            logo => { type => 'boolean' },
        },
    },
    code => sub {
        my @logo = glob("$ETC/userlogo.*");
        my $res = { logo => (@logo ? 1 : 0) };
        if (open(my $fh, '<', "$ETC/brand")) {
            while (my $l = <$fh>) {
                $res->{title} = $1 if $l =~ m/^title=(.*)$/;
            }
            close($fh);
        }
        return $res;
    },
});

__PACKAGE__->register_method({
    name => 'set_brand',
    path => '',
    method => 'PUT',
    protected => 1,
    proxyto => 'node',
    description => "Set or clear the node header's logo (PNG) and title.",
    permissions => { check => ['perm', '/nodes/{node}', ['Sys.Modify']] },
    parameters => {
        additionalProperties => 0,
        properties => {
            node => get_standard_option('pve-node'),
            title => {
                type => 'string',
                optional => 1,
                pattern => $TITLE,
                description => 'Replaces "Virtual Environment" next to the logo.',
            },
            png => {
                type => 'string',
                optional => 1,
                maxLength => 4 * int(($MAX_PNG + 2) / 3),
                pattern => '[A-Za-z0-9+/]+={0,2}',
                description => 'The logo: a PNG image, base64 encoded.',
            },
            delete => {
                type => 'string',
                optional => 1,
                pattern => '(logo|title)(,(logo|title))?',
                description => 'What to remove: logo, title or both.',
            },
        },
    },
    returns => { type => 'null' },
    code => sub {
        my ($param) = @_;
        my %del = map { $_ => 1 } split(/,/, $param->{delete} // '');
        die "give a logo or delete it, not both\n" if $del{logo} && defined($param->{png});
        die "give a title or delete it, not both\n" if $del{title} && defined($param->{title});

        if ($del{logo}) {
            run_command([$BIN, 'logo', 'none', '--quiet']);
        } elsif (defined($param->{png})) {
            my $data = decode_base64($param->{png});
            die "the logo is not a PNG image\n" if substr($data, 0, 8) ne "\x89PNG\r\n\x1a\n";
            die "the logo is larger than 300 KB\n" if length($data) > $MAX_PNG;
            my $tmp = "/var/tmp/pvetheme-upload-$$.png";
            PVE::Tools::file_set_contents($tmp, $data, 0600);
            eval { run_command([$BIN, 'logo', $tmp, '--quiet']) };
            my $err = $@;
            unlink($tmp);
            die $err if $err;
        }

        if ($del{title}) {
            run_command([$BIN, 'title', 'none', '--quiet']);
        } elsif (defined($param->{title})) {
            run_command([$BIN, 'title', $param->{title}, '--quiet']);
        }
        return undef;
    },
});

1;
